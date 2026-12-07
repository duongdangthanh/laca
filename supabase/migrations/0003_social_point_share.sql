-- New social matches use actual versus expected point share.
-- Existing ledger entries and profile ratings are carried forward.
alter table public.rating_transactions
  add column actual_point_share numeric,
  add column expected_point_share numeric;

create or replace view public.rating_history with (security_invoker = on) as
select t.id, t.match_id, t.profile_id, t.rating_before, t.delta, t.rating_after, t.created_at,
  m.format, m.played_at, e.name as event_name, mp.team,
  (select string_agg(pp.full_name, ' & ') from match_players x join profiles pp on pp.id = x.profile_id
     where x.match_id = m.id and x.team <> mp.team) as opponents,
  (select jsonb_agg(jsonb_build_object('a', g.score_a, 'b', g.score_b) order by g.idx) from match_games g where g.match_id = m.id) as games,
  t.actual_point_share, t.expected_point_share
from rating_transactions t
join matches m on m.id = t.match_id
join match_players mp on mp.match_id = m.id and mp.profile_id = t.profile_id
left join events e on e.id = m.event_id;

create or replace function public.record_social_match(
  p_id uuid, p_played_at timestamptz, p_format text,
  p_team_a uuid[], p_team_b uuid[], p_games jsonb
) returns uuid
language plpgsql security definer set search_path = public
as $$
declare
  team_size int;
  participants uuid[];
  wins_a int;
  wins_b int;
  points_a numeric;
  points_b numeric;
  actual_a numeric;
  expected_a numeric;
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

  select count(*) filter (where g.a > g.b), count(*) filter (where g.b > g.a),
         sum(g.a), sum(g.b)
    into wins_a, wins_b, points_a, points_b
  from jsonb_to_recordset(p_games) as g(a int, b int);
  if wins_a = wins_b then raise exception 'Số game thắng đang hòa. Cần có một đội thắng trận.'; end if;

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
  -- Keep the point-share model in sync with socialRatingChange() in src/lib/format.ts.
  actual_a := points_a / (points_a + points_b);
  expected_a := 1 / (1 + power(10, greatest(-16, least(16, (avg_b - avg_a) / 800.0))));
  -- Normalize precision before rounding whole points so .5 rounds consistently in JS and PostgreSQL.
  delta_a := round(round(48 * (actual_a - expected_a), 10));
  delta_b := -delta_a;

  insert into public.rating_transactions (
    match_id, profile_id, rating_before, delta, rating_after, created_at,
    actual_point_share, expected_point_share
  )
    select p_id, p.id, p.rating, change.delta, p.rating + change.delta, applied_at,
      case when mp.team = 'A' then actual_a else 1 - actual_a end,
      case when mp.team = 'A' then expected_a else 1 - expected_a end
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
