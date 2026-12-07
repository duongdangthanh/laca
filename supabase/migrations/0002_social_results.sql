-- Social results are entered by any visitor and applied in one transaction.
alter table public.matches alter column submitted_by drop not null;

alter table public.profiles
  add constraint profiles_name_length check (char_length(btrim(full_name)) between 1 and 100) not valid,
  add constraint profiles_bio_length check (bio is null or char_length(bio) <= 500) not valid;

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, left(coalesce(
    nullif(btrim(new.raw_user_meta_data->>'full_name'), ''),
    nullif(split_part(new.email, '@', 1), ''),
    'Thành viên Laca'
  ), 100));
  return new;
end $$;

drop policy "update own profile" on public.profiles;
create policy "update own profile" on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());
revoke update on public.profiles from public, anon, authenticated;
grant update (full_name, gender, handedness, bio, rating_public) on public.profiles to authenticated;
grant select on public.profiles to anon, authenticated;

create or replace view public.member_stats with (security_invoker = on) as
with results as (
  select m.id, m.played_at,
    case
      when count(*) filter (where g.score_a > g.score_b) > count(*) filter (where g.score_b > g.score_a)
        then 'A'::team_side
      when count(*) filter (where g.score_b > g.score_a) > count(*) filter (where g.score_a > g.score_b)
        then 'B'::team_side
    end as winner
  from public.matches m join public.match_games g on g.match_id = m.id
  where m.status = 'confirmed' and m.event_id is null
  group by m.id
),
agg as (
  select mp.profile_id,
    count(*)::int as matches,
    count(*) filter (where results.winner = mp.team)::int as wins,
    count(*) filter (where results.played_at >= now() - interval '90 days')::int as matches_90d
  from results join public.match_players mp on mp.match_id = results.id
  where results.winner is not null
  group by mp.profile_id
)
select p.id, p.full_name, p.gender, p.handedness, p.bio, p.avatar_url, p.rating, p.role, p.joined_at,
  coalesce(a.matches, 0) as matches,
  coalesce(a.wins, 0) as wins,
  coalesce(a.matches_90d, 0) as matches_90d,
  case when coalesce(a.matches_90d, 0) >= 10
       then (rank() over (partition by coalesce(a.matches_90d, 0) >= 10 order by p.rating desc))::int
  end as rank,
  p.rating_public
from public.profiles p left join agg a on a.profile_id = p.id;

grant select on public.member_stats, public.rating_history to anon, authenticated;
grant select on public.matches, public.match_players, public.match_games,
  public.rating_transactions, public.events to anon, authenticated;

create function public.record_social_match(
  p_id uuid, p_played_at timestamptz, p_format text,
  p_team_a uuid[], p_team_b uuid[], p_games jsonb
) returns uuid
language plpgsql security definer set search_path = public
as $$
declare
  team_size int;
  participants uuid[];
  winner public.team_side;
  wins_a int;
  wins_b int;
  avg_a numeric;
  avg_b numeric;
  delta_a int;
  delta_b int;
  applied_at timestamptz;
begin
  if p_id is null or p_played_at is null or not isfinite(p_played_at) or p_played_at > now() then
    raise exception 'Thời điểm thi đấu không hợp lệ.';
  end if;

  team_size := case p_format
    when 'Đánh đơn' then 1
    when 'Đôi nam' then 2 when 'Đôi nữ' then 2 when 'Đôi nam nữ' then 2
    when 'Đồng đội 3v3' then 3 when 'Đồng đội 4v4' then 4 when 'Đồng đội 6v6' then 6
  end;
  if team_size is null then raise exception 'Thể thức thi đấu không hợp lệ.'; end if;
  if cardinality(p_team_a) is distinct from team_size or cardinality(p_team_b) is distinct from team_size
    or array_ndims(p_team_a) <> 1 or array_ndims(p_team_b) <> 1 then
    raise exception 'Mỗi đội cần đúng % người.', team_size;
  end if;

  participants := p_team_a || p_team_b;
  if (select count(distinct id) from unnest(participants) as player(id)) <> team_size * 2 then
    raise exception 'Mỗi người chỉ có thể xuất hiện một lần trong trận.';
  end if;
  if jsonb_typeof(p_games) is distinct from 'array' then raise exception 'Danh sách game không hợp lệ.'; end if;
  if jsonb_array_length(p_games) = 0 then raise exception 'Trận cần ít nhất một game.'; end if;
  if exists (
    select 1 from jsonb_array_elements(p_games) as game(value)
    where case
      when jsonb_typeof(value->'a') = 'number' and jsonb_typeof(value->'b') = 'number'
        and (value->>'a') ~ '^[0-9]{1,10}$' and (value->>'b') ~ '^[0-9]{1,10}$'
      then (value->>'a')::bigint > 2147483647 or (value->>'b')::bigint > 2147483647
        or value->'a' = value->'b'
      else true
    end
  ) then raise exception 'Mỗi game cần hai điểm nguyên hợp lệ và một đội thắng.'; end if;

  select count(*) filter (where (value->>'a')::int > (value->>'b')::int),
         count(*) filter (where (value->>'b')::int > (value->>'a')::int)
    into wins_a, wins_b
  from jsonb_array_elements(p_games) as game(value);
  if wins_a = wins_b then raise exception 'Số game thắng đang hòa. Cần có một đội thắng trận.'; end if;
  winner := case when wins_a > wins_b then 'A'::team_side else 'B'::team_side end;

  -- Lock all affected ratings in a consistent order before taking the Elo snapshot.
  perform id from public.profiles where id = any(participants) order by id for update;
  if (select count(*) from public.profiles where id = any(participants)) <> team_size * 2 then
    raise exception 'Không tìm thấy một hoặc nhiều người chơi.';
  end if;

  applied_at := clock_timestamp();
  insert into public.matches (id, format, status, played_at, confirmed_at, created_at)
    values (p_id, p_format, 'confirmed', p_played_at, applied_at, applied_at)
    on conflict (id) do nothing;

  if not found then
    if exists (
      select 1 from public.matches m
      where m.id = p_id and m.event_id is null and m.submitted_by is null and m.status = 'confirmed'
        and m.played_at = p_played_at and m.format = p_format
        and (select array_agg(mp.profile_id order by mp.profile_id) from public.match_players mp
             where mp.match_id = m.id and mp.team = 'A')
          = array(select id from unnest(p_team_a) as player(id) order by id)
        and (select array_agg(mp.profile_id order by mp.profile_id) from public.match_players mp
             where mp.match_id = m.id and mp.team = 'B')
          = array(select id from unnest(p_team_b) as player(id) order by id)
        and (select jsonb_agg(jsonb_build_object('a', g.score_a, 'b', g.score_b) order by g.idx)
             from public.match_games g where g.match_id = m.id) = p_games
    ) then return p_id; end if;
    raise exception 'Trận này đã được ghi nhận với kết quả khác.';
  end if;

  insert into public.match_players (match_id, profile_id, team)
    select p_id, id, case when id = any(p_team_a) then 'A'::team_side else 'B'::team_side end
    from unnest(participants) as player(id);
  insert into public.match_games (match_id, idx, score_a, score_b)
    select p_id, idx, (value->>'a')::int, (value->>'b')::int
    from jsonb_array_elements(p_games) with ordinality as game(value, idx);

  select avg(rating) filter (where id = any(p_team_a)),
         avg(rating) filter (where id = any(p_team_b))
    into avg_a, avg_b
  from public.profiles where id = any(participants);
  delta_a := round(32 * ((case when winner = 'A' then 1 else 0 end)
                        - 1 / (1 + power(10, (avg_b - avg_a) / 400.0))));
  delta_b := -delta_a;

  insert into public.rating_transactions (match_id, profile_id, rating_before, delta, rating_after, created_at)
    select p_id, p.id, p.rating, change.delta, p.rating + change.delta, applied_at
    from public.profiles p join public.match_players mp on mp.profile_id = p.id
    cross join lateral (select case when mp.team = 'A' then delta_a else delta_b end as delta) change
    where mp.match_id = p_id;
  update public.profiles p set rating = t.rating_after
    from public.rating_transactions t where t.match_id = p_id and t.profile_id = p.id;
  insert into public.notifications (profile_id, icon, title, body, link, created_at)
    select profile_id, '📈', 'Trận social đã được ghi nhận',
      'Rating ' || rating_before || ' → ' || rating_after, '/app/rating', applied_at
    from public.rating_transactions where match_id = p_id;

  return p_id;
end $$;

revoke execute on function public.record_social_match(uuid, timestamptz, text, uuid[], uuid[], jsonb) from public;
grant execute on function public.record_social_match(uuid, timestamptz, text, uuid[], uuid[], jsonb) to anon, authenticated;

-- Preserve existing records and remove the old confirmation workflow from client access.
revoke execute on function public.submit_match(uuid, text, uuid[], uuid[], jsonb) from public, anon, authenticated;
revoke execute on function public.confirm_match(uuid) from public, anon, authenticated;
revoke execute on function public.dispute_match(uuid, text, text) from public, anon, authenticated;
