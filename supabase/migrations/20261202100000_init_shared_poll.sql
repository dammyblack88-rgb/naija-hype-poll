create table public.candidates (
  id text primary key check (char_length(id) between 1 and 100),
  name text not null check (char_length(trim(name)) between 1 and 60),
  title text not null default 'Community submission' check (char_length(title) between 1 and 100),
  party text not null check (char_length(trim(party)) between 1 and 60),
  country text not null check (char_length(country) between 1 and 60),
  initials text not null check (char_length(initials) between 1 and 4),
  color text not null check (color in ('green', 'red', 'blue', 'orange', 'purple', 'yellow')),
  initial_score integer not null default 1 check (initial_score >= 0),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  created_by uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

create table public.votes (
  candidate_id text not null references public.candidates (id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (candidate_id, user_id)
);

create table public.shoutouts (
  id uuid primary key default gen_random_uuid(),
  candidate_id text not null references public.candidates (id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  text text not null check (char_length(trim(text)) between 1 and 100),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  created_at timestamptz not null default now()
);

create index shoutouts_candidate_created_idx
  on public.shoutouts (candidate_id, created_at desc)
  where status = 'approved';

create index candidates_pending_created_idx
  on public.candidates (created_at)
  where status = 'pending';

create index shoutouts_pending_created_idx
  on public.shoutouts (created_at)
  where status = 'pending';

create or replace function public.is_poll_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((auth.jwt() -> 'app_metadata' ->> 'poll_admin') = 'true', false);
$$;

revoke all on function public.is_poll_admin() from public;
grant execute on function public.is_poll_admin() to authenticated;

alter table public.candidates enable row level security;
alter table public.votes enable row level security;
alter table public.shoutouts enable row level security;

create policy "Anyone can read approved candidates"
  on public.candidates for select
  to anon, authenticated
  using (status = 'approved' or (select public.is_poll_admin()));

create policy "Signed-in users can submit candidates for review"
  on public.candidates for insert
  to authenticated
  with check (
    created_by = (select auth.uid())
    and status = 'pending'
    and id like 'community-%'
    and title = 'Community submission'
    and initial_score = 1
    and country in ('Nigeria', 'Global')
  );

create policy "Admins can review candidates"
  on public.candidates for update
  to authenticated
  using ((select public.is_poll_admin()))
  with check ((select public.is_poll_admin()));

create policy "Users can read their own votes"
  on public.votes for select
  to authenticated
  using (user_id = (select auth.uid()));

create policy "Signed-in users can vote once for approved candidates"
  on public.votes for insert
  to authenticated
  with check (
    user_id = (select auth.uid())
    and exists (
      select 1
      from public.candidates
      where candidates.id = votes.candidate_id
        and candidates.status = 'approved'
    )
  );

create policy "Anyone can read approved shoutouts"
  on public.shoutouts for select
  to anon, authenticated
  using (status = 'approved' or (select public.is_poll_admin()));

create policy "Signed-in users can submit shoutouts for review"
  on public.shoutouts for insert
  to authenticated
  with check (
    user_id = (select auth.uid())
    and status = 'pending'
    and exists (
      select 1
      from public.candidates
      where candidates.id = shoutouts.candidate_id
        and candidates.status = 'approved'
    )
  );

create policy "Admins can review shoutouts"
  on public.shoutouts for update
  to authenticated
  using ((select public.is_poll_admin()))
  with check ((select public.is_poll_admin()));

insert into public.candidates (id, name, title, party, country, initials, color, initial_score, status)
values
  ('bola-tinubu', 'Bola Ahmed Tinubu', 'President of Nigeria', 'APC', 'Nigeria', 'BT', 'green', 24860, 'approved'),
  ('peter-obi', 'Peter Obi', 'Former Governor', 'Labour Party', 'Nigeria', 'PO', 'red', 22140, 'approved'),
  ('donald-trump', 'Donald Trump', 'President of the United States', 'Republican', 'United States', 'DT', 'blue', 19420, 'approved'),
  ('atiku-abubakar', 'Atiku Abubakar', 'Former Vice President', 'PDP', 'Nigeria', 'AA', 'blue', 16890, 'approved'),
  ('narendra-modi', 'Narendra Modi', 'Prime Minister of India', 'BJP', 'India', 'NM', 'orange', 15330, 'approved'),
  ('kamala-harris', 'Kamala Harris', 'Former Vice President', 'Democratic', 'United States', 'KH', 'purple', 14280, 'approved'),
  ('kwankwaso', 'Rabiu Kwankwaso', 'Former Governor', 'NNPP', 'Nigeria', 'RK', 'red', 12650, 'approved'),
  ('cyril-ramaphosa', 'Cyril Ramaphosa', 'President of South Africa', 'ANC', 'South Africa', 'CR', 'yellow', 10840, 'approved');

create view public.candidate_leaderboard
with (security_invoker = false)
as
select
  candidates.id,
  candidates.name,
  candidates.title,
  candidates.party,
  candidates.country,
  candidates.initials,
  candidates.color,
  candidates.initial_score + count(votes.user_id)::integer as hype
from public.candidates
left join public.votes on votes.candidate_id = candidates.id
where candidates.status = 'approved'
group by candidates.id;

revoke all on public.candidate_leaderboard from public;
grant select on public.candidate_leaderboard to anon, authenticated;

revoke all on public.candidates, public.votes, public.shoutouts from public, anon, authenticated;
grant select, update on public.candidates to authenticated;
grant insert (id, name, party, country, initials, color) on public.candidates to authenticated;
grant select on public.votes to authenticated;
grant insert (candidate_id) on public.votes to authenticated;
grant select, update on public.shoutouts to authenticated;
grant insert (candidate_id, text) on public.shoutouts to authenticated;
