-- =====================================================================
-- Laca Team · schema khởi tạo (Supabase / Postgres 15)
-- Chạy trong Supabase Dashboard › SQL Editor, hoặc `supabase db push`.
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------- enums ----------
create type event_kind   as enum ('train', 'mini', 'tour');
create type event_state  as enum ('draft', 'open', 'live', 'done');
create type match_status as enum ('pending', 'confirmed', 'disputed', 'cancelled');
create type reg_status   as enum ('registered', 'waitlist', 'cancelled');
create type team_side    as enum ('A', 'B');

-- ---------- profiles (1-1 với auth.users) ----------
create table public.profiles (
  id            uuid primary key references auth.users(id) on delete cascade,
  full_name     text not null,
  gender        text check (gender in ('nam', 'nu')),
  handedness    text check (handedness in ('Tay phải', 'Tay trái')),
  bio           text,
  avatar_url    text,
  rating        int  not null default 1500,
  rating_public boolean not null default true,
  role          text not null default 'member' check (role in ('member', 'admin')),
  joined_at     date not null default current_date,
  created_at    timestamptz not null default now()
);

-- Tự tạo profile khi có user mới đăng ký (magic link)
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1)));
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

create function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and role = 'admin');
$$;

-- ---------- events ----------
create table public.events (
  id           uuid primary key default gen_random_uuid(),
  name         text not null,
  kind         event_kind not null,
  state        event_state not null default 'draft',
  starts_at    timestamptz not null,
  ends_at      timestamptz,
  place        text not null,
  formats      text not null default '',
  capacity     int  not null default 16,
  reg_deadline timestamptz,
  fee          int,
  description  text,
  cover_url    text,
  created_at   timestamptz not null default now()
);

create table public.event_registrations (
  id         uuid primary key default gen_random_uuid(),
  event_id   uuid not null references events(id) on delete cascade,
  profile_id uuid not null references profiles(id) on delete cascade,
  format     text not null,
  partner_id uuid references profiles(id),
  status     reg_status not null default 'registered',
  created_at timestamptz not null default now(),
  unique (event_id, profile_id, format)
);

create view public.event_overview with (security_invoker = on) as
select e.*,
  (select count(*) from event_registrations r where r.event_id = e.id and r.status = 'registered')::int as registered,
  (select count(*) from event_registrations r where r.event_id = e.id and r.status = 'waitlist')::int  as waitlist
from events e
where e.state <> 'draft' or public.is_admin();

-- ---------- matches ----------
create table public.matches (
  id           uuid primary key default gen_random_uuid(),
  event_id     uuid references events(id) on delete set null,
  format       text not null,
  status       match_status not null default 'pending',
  played_at    timestamptz not null default now(),
  submitted_by uuid not null,
  confirmed_by uuid references profiles(id),
  confirmed_at timestamptz,
  created_at   timestamptz not null default now(),
  constraint matches_submitted_by_fkey foreign key (submitted_by) references profiles(id)
);

create table public.match_players (
  match_id   uuid not null references matches(id) on delete cascade,
  profile_id uuid not null references profiles(id),
  team       team_side not null,
  primary key (match_id, profile_id)   -- 1 người không thể ở cả 2 đội
);

create table public.match_games (
  match_id uuid not null references matches(id) on delete cascade,
  idx      int  not null,
  score_a  int  not null check (score_a >= 0),
  score_b  int  not null check (score_b >= 0),
  primary key (match_id, idx),
  check (score_a <> score_b)           -- game không được hoà
);

create table public.match_disputes (
  id          uuid primary key default gen_random_uuid(),
  match_id    uuid not null references matches(id) on delete cascade,
  raised_by   uuid not null references profiles(id),
  reason      text not null,
  note        text,
  resolved_at timestamptz,
  resolution  text,
  created_at  timestamptz not null default now()
);

create table public.rating_transactions (
  id            uuid primary key default gen_random_uuid(),
  match_id      uuid not null references matches(id) on delete cascade,
  profile_id    uuid not null references profiles(id) on delete cascade,
  rating_before int not null,
  delta         int not null,
  rating_after  int not null,
  created_at    timestamptz not null default now(),
  unique (match_id, profile_id)
);

-- ---------- notifications ----------
create table public.notifications (
  id         uuid primary key default gen_random_uuid(),
  profile_id uuid not null references profiles(id) on delete cascade,
  icon       text not null default '🔔',
  title      text not null,
  body       text not null default '',
  link       text,
  read_at    timestamptz,
  created_at timestamptz not null default now()
);
create index on notifications (profile_id, created_at desc);

-- ---------- join requests (form "Xin gia nhập CLB" — khách chưa đăng nhập) ----------
create table public.join_requests (
  id         uuid primary key default gen_random_uuid(),
  full_name  text not null,
  phone      text not null,
  level      text,
  note       text,
  handled    boolean not null default false,
  created_at timestamptz not null default now()
);

-- ---------- views ----------
-- Thống kê thành viên + thứ hạng (cần >= 10 trận đã xác nhận trong 90 ngày)
create view public.member_stats with (security_invoker = on) as
with played as (
  select mp.profile_id, m.id, m.played_at,
    case when (select count(*) filter (where g.score_a > g.score_b) from match_games g where g.match_id = m.id)
            > (select count(*) filter (where g.score_b > g.score_a) from match_games g where g.match_id = m.id)
         then 'A' else 'B' end::team_side as winner,
    mp.team
  from match_players mp join matches m on m.id = mp.match_id
  where m.status = 'confirmed'
),
agg as (
  select profile_id,
    count(*)::int as matches,
    count(*) filter (where winner = team)::int as wins,
    count(*) filter (where played_at > now() - interval '90 days')::int as matches_90d
  from played group by profile_id
)
select p.id, p.full_name, p.gender, p.handedness, p.bio, p.avatar_url, p.rating, p.role, p.joined_at,
  coalesce(a.matches, 0) as matches, coalesce(a.wins, 0) as wins, coalesce(a.matches_90d, 0) as matches_90d,
  case when coalesce(a.matches_90d, 0) >= 10
       then (rank() over (partition by coalesce(a.matches_90d, 0) >= 10 order by p.rating desc))::int end as rank
from profiles p left join agg a on a.profile_id = p.id;

-- Lịch sử rating kèm thông tin trận (cho màn Rating)
create view public.rating_history with (security_invoker = on) as
select t.id, t.match_id, t.profile_id, t.rating_before, t.delta, t.rating_after, t.created_at,
  m.format, m.played_at, e.name as event_name, mp.team,
  (select string_agg(pp.full_name, ' & ') from match_players x join profiles pp on pp.id = x.profile_id
     where x.match_id = m.id and x.team <> mp.team) as opponents,
  (select jsonb_agg(jsonb_build_object('a', g.score_a, 'b', g.score_b) order by g.idx) from match_games g where g.match_id = m.id) as games
from rating_transactions t
join matches m on m.id = t.match_id
join match_players mp on mp.match_id = m.id and mp.profile_id = t.profile_id
left join events e on e.id = m.event_id;

-- =====================================================================
-- RPC
-- =====================================================================

-- Nhập kết quả: người gửi phải nằm trong đội A
create function public.submit_match(
  p_event_id uuid, p_format text, p_team_a uuid[], p_team_b uuid[], p_games jsonb
) returns uuid language plpgsql security definer set search_path = public as $$
declare v_id uuid; v_uid uuid := auth.uid(); g jsonb; pid uuid;
begin
  if v_uid is null then raise exception 'Chưa đăng nhập'; end if;
  if not (v_uid = any(p_team_a)) then raise exception 'Người nhập phải thuộc Đội A'; end if;
  if coalesce(array_length(p_team_a,1),0) = 0 or coalesce(array_length(p_team_b,1),0) = 0 then
    raise exception 'Mỗi đội cần ít nhất một thành viên'; end if;
  if p_team_a && p_team_b then raise exception 'Một người không thể ở cả hai đội'; end if;
  if jsonb_array_length(p_games) = 0 then raise exception 'Cần ít nhất một game'; end if;

  insert into matches (event_id, format, submitted_by) values (p_event_id, p_format, v_uid) returning id into v_id;
  foreach pid in array p_team_a loop insert into match_players values (v_id, pid, 'A'); end loop;
  foreach pid in array p_team_b loop insert into match_players values (v_id, pid, 'B'); end loop;
  for g in select * from jsonb_array_elements(p_games) loop
    insert into match_games values (v_id, (g->>'idx')::int, (g->>'score_a')::int, (g->>'score_b')::int);
  end loop;

  insert into notifications (profile_id, icon, title, body, link)
  select x, '⏳', (select full_name from profiles where id = v_uid) || ' đã nhập kết quả cần bạn xác nhận',
         p_format, '/app/xac-nhan'
  from unnest(p_team_b) x;
  return v_id;
end $$;

-- Xác nhận: người xác nhận phải thuộc Đội B. Tính Elo đồng đội (K=32) — khớp eloDelta() ở src/lib/format.ts
create function public.confirm_match(p_match_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare v_uid uuid := auth.uid(); avg_a numeric; avg_b numeric; wins_a int; wins_b int;
        a_won boolean; k constant int := 32; r record; d int;
begin
  if not exists (select 1 from match_players where match_id = p_match_id and profile_id = v_uid and team = 'B') then
    raise exception 'Chỉ thành viên Đội B được xác nhận'; end if;
  if (select status from matches where id = p_match_id) <> 'pending' then
    raise exception 'Trận không ở trạng thái chờ xác nhận'; end if;

  select avg(p.rating) filter (where mp.team='A'), avg(p.rating) filter (where mp.team='B')
    into avg_a, avg_b
    from match_players mp join profiles p on p.id = mp.profile_id where mp.match_id = p_match_id;
  select count(*) filter (where score_a > score_b), count(*) filter (where score_b > score_a)
    into wins_a, wins_b from match_games where match_id = p_match_id;
  a_won := wins_a > wins_b;

  for r in select mp.profile_id, mp.team, p.rating from match_players mp join profiles p on p.id = mp.profile_id
           where mp.match_id = p_match_id for update of p loop
    if r.team = 'A' then
      d := round(k * ((case when a_won then 1 else 0 end) - 1 / (1 + power(10, (avg_b - avg_a) / 400.0))));
    else
      d := round(k * ((case when a_won then 0 else 1 end) - 1 / (1 + power(10, (avg_a - avg_b) / 400.0))));
    end if;
    insert into rating_transactions (match_id, profile_id, rating_before, delta, rating_after)
      values (p_match_id, r.profile_id, r.rating, d, r.rating + d);
    update profiles set rating = rating + d where id = r.profile_id;
    insert into notifications (profile_id, icon, title, body, link)
      values (r.profile_id, '📈', 'Rating của bạn ' || case when d >= 0 then 'tăng ' else 'giảm ' end || abs(d) || ' điểm',
              r.rating || ' → ' || (r.rating + d), '/app/rating');
  end loop;

  update matches set status = 'confirmed', confirmed_by = v_uid, confirmed_at = now() where id = p_match_id;
end $$;

create function public.dispute_match(p_match_id uuid, p_reason text, p_note text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from match_players where match_id = p_match_id and profile_id = auth.uid() and team = 'B') then
    raise exception 'Chỉ thành viên Đội B được phản đối'; end if;
  insert into match_disputes (match_id, raised_by, reason, note) values (p_match_id, auth.uid(), p_reason, nullif(p_note, ''));
  update matches set status = 'disputed' where id = p_match_id and status = 'pending';
end $$;

-- =====================================================================
-- Row Level Security
-- =====================================================================
alter table profiles            enable row level security;
alter table events              enable row level security;
alter table event_registrations enable row level security;
alter table matches             enable row level security;
alter table match_players       enable row level security;
alter table match_games         enable row level security;
alter table match_disputes      enable row level security;
alter table rating_transactions enable row level security;
alter table notifications       enable row level security;
alter table join_requests       enable row level security;

-- Đọc công khai (trang chủ, BXH, sự kiện, hồ sơ công khai)
create policy "public read profiles"   on profiles            for select using (true);
create policy "public read events"     on events              for select using (state <> 'draft' or is_admin());
create policy "public read regs"       on event_registrations for select using (true);
create policy "public read matches"    on matches             for select using (true);
create policy "public read players"    on match_players       for select using (true);
create policy "public read games"      on match_games         for select using (true);
create policy "read rating tx"         on rating_transactions for select
  using (profile_id = auth.uid() or exists (select 1 from profiles p where p.id = profile_id and p.rating_public) or is_admin());

-- Thành viên
create policy "update own profile"     on profiles for update using (id = auth.uid())
  with check (id = auth.uid() and role = (select role from profiles where id = auth.uid())
              and rating = (select rating from profiles where id = auth.uid()));
create policy "register self"          on event_registrations for insert with check (profile_id = auth.uid());
create policy "cancel own reg"         on event_registrations for update using (profile_id = auth.uid());
create policy "own notifications"      on notifications for select using (profile_id = auth.uid());
create policy "mark own notifications" on notifications for update using (profile_id = auth.uid());
create policy "read own disputes"      on match_disputes for select using (raised_by = auth.uid() or is_admin());

-- Khách gửi form gia nhập
create policy "anyone can request join" on join_requests for insert with check (true);

-- Admin
create policy "admin events"   on events         for all using (is_admin()) with check (is_admin());
create policy "admin joins"    on join_requests  for select using (is_admin());
create policy "admin disputes" on match_disputes for update using (is_admin());
create policy "admin matches"  on matches        for update using (is_admin());
