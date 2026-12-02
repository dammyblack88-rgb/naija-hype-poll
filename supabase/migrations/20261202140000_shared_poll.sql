create extension if not exists pgcrypto;

create table if not exists public.candidates (
  id text primary key,
  name text not null check (char_length(btrim(name)) between 1 and 60),
  title text not null default 'Community submission',
  party text not null check (char_length(btrim(party)) between 1 and 60),
  country text not null,
  initials text not null,
  color text not null check (color in ('green', 'red', 'blue', 'orange', 'purple', 'yellow')),
  hype integer not null default 0 check (hype >= 0),
  is_approved boolean not null default true,
  submitted_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create unique index if not exists candidates_name_country_unique
  on public.candidates (lower(btrim(name)), lower(btrim(country)));

create table if not exists public.votes (
  candidate_id text not null references public.candidates(id) on delete cascade,
  voter_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (candidate_id, voter_id)
);

create table if not exists public.shoutouts (
  id uuid primary key default gen_random_uuid(),
  candidate_id text not null references public.candidates(id) on delete cascade,
  text text not null check (char_length(btrim(text)) between 1 and 100),
  submitted_by uuid not null references auth.users(id) on delete cascade,
  is_approved boolean not null default false,
  created_at timestamptz not null default now(),
  unique (candidate_id, submitted_by)
);

alter table public.candidates enable row level security;
alter table public.votes enable row level security;
alter table public.shoutouts enable row level security;
grant usage on schema public to anon, authenticated;
revoke all on public.candidates, public.votes, public.shoutouts from anon, authenticated;
grant select (id, name, title, party, country, initials, color, hype, is_approved)
  on public.candidates to anon, authenticated;
grant select (id, candidate_id, text, is_approved, created_at)
  on public.shoutouts to anon, authenticated;

drop policy if exists "Anyone can read approved candidates" on public.candidates;
create policy "Anyone can read approved candidates"
  on public.candidates for select
  using (is_approved = true);

drop policy if exists "Anyone can read approved shoutouts" on public.shoutouts;
create policy "Anyone can read approved shoutouts"
  on public.shoutouts for select
  using (is_approved = true);

insert into public.candidates (id, name, title, party, country, initials, color, hype)
values
  ('bola-tinubu', 'Bola Ahmed Tinubu', 'President of Nigeria', 'APC', 'Nigeria', 'BT', 'green', 0),
  ('peter-obi', 'Peter Obi', 'Former Governor', 'Labour Party', 'Nigeria', 'PO', 'red', 0),
  ('donald-trump', 'Donald Trump', 'President of the United States', 'Republican', 'United States', 'DT', 'blue', 0),
  ('atiku-abubakar', 'Atiku Abubakar', 'Former Vice President', 'PDP', 'Nigeria', 'AA', 'blue', 0),
  ('narendra-modi', 'Narendra Modi', 'Prime Minister of India', 'BJP', 'India', 'NM', 'orange', 0),
  ('kamala-harris', 'Kamala Harris', 'Former Vice President', 'Democratic', 'United States', 'KH', 'purple', 0),
  ('kwankwaso', 'Rabiu Kwankwaso', 'Former Governor', 'NNPP', 'Nigeria', 'RK', 'red', 0),
  ('cyril-ramaphosa', 'Cyril Ramaphosa', 'President of South Africa', 'ANC', 'South Africa', 'CR', 'yellow', 0)
on conflict (id) do nothing;

create or replace function public.my_vote_ids()
returns text[]
language sql
security definer
set search_path = public, pg_temp
as $$
  select coalesce(array_agg(candidate_id), '{}'::text[])
  from public.votes
  where voter_id = auth.uid();
$$;

create or replace function public.cast_vote(p_candidate_id text)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  current_voter uuid := auth.uid();
  current_hype integer;
  vote_added boolean := false;
begin
  if current_voter is null then
    raise exception 'An anonymous session is required to vote.';
  end if;

  if not exists (
    select 1 from public.candidates
    where id = p_candidate_id and is_approved = true
  ) then
    raise exception 'This candidate is not available for voting.';
  end if;

  insert into public.votes (candidate_id, voter_id)
  values (p_candidate_id, current_voter)
  on conflict do nothing;
  vote_added := found;

  if vote_added then
    update public.candidates
    set hype = hype + 1
    where id = p_candidate_id and is_approved = true
    returning hype into current_hype;
  else
    select hype into current_hype
    from public.candidates
    where id = p_candidate_id and is_approved = true;
  end if;

  if current_hype is null then
    raise exception 'This candidate is not available for voting.';
  end if;

  return jsonb_build_object('accepted', vote_added, 'hype', current_hype);
end;
$$;

create or replace function public.submit_candidate(
  p_name text,
  p_party text,
  p_country text
)
returns text
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  current_submitter uuid := auth.uid();
  cleaned_name text := btrim(p_name);
  cleaned_party text := btrim(p_party);
  new_id text;
begin
  if current_submitter is null then
    raise exception 'An anonymous session is required to submit a candidate.';
  end if;
  if char_length(cleaned_name) not between 1 and 60
     or char_length(cleaned_party) not between 1 and 60
     or cleaned_name is null
     or cleaned_party is null
     or p_country is null
     or p_country not in ('Nigeria', 'Global') then
    raise exception 'Enter a valid candidate name, party or role, and region.';
  end if;
  if (
    select count(*) from public.candidates
    where submitted_by = current_submitter
      and created_at > now() - interval '24 hours'
  ) >= 3 then
    raise exception 'Candidate submission limit reached. Try again later.';
  end if;
  if exists (
    select 1 from public.candidates
    where lower(btrim(name)) = lower(cleaned_name)
      and lower(btrim(country)) = lower(btrim(p_country))
  ) then
    raise exception 'A candidate with that name and region already exists or is awaiting review.';
  end if;

  new_id := gen_random_uuid()::text;
  insert into public.candidates (
    id, name, title, party, country, initials, color, hype, is_approved, submitted_by
  ) values (
    new_id,
    cleaned_name,
    'Community submission',
    cleaned_party,
    p_country,
    upper(left(cleaned_name, 1) || coalesce(substring(cleaned_name from '\s+(\S)'), '')),
    (array['green', 'red', 'blue', 'orange', 'purple', 'yellow'])[1 + floor(random() * 6)::integer],
    0,
    false,
    current_submitter
  );
  return new_id;
end;
$$;

create or replace function public.submit_shoutout(p_candidate_id text, p_text text)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  current_submitter uuid := auth.uid();
  cleaned_text text := btrim(p_text);
  new_id uuid;
begin
  if current_submitter is null then
    raise exception 'An anonymous session is required to post a shoutout.';
  end if;
  if cleaned_text is null or char_length(cleaned_text) not between 1 and 100 then
    raise exception 'Shoutouts must be between 1 and 100 characters.';
  end if;
  if not exists (
    select 1 from public.candidates
    where id = p_candidate_id and is_approved = true
  ) then
    raise exception 'This candidate is not available.';
  end if;
  if (
    select count(*) from public.shoutouts
    where submitted_by = current_submitter
      and created_at > now() - interval '24 hours'
  ) >= 10 then
    raise exception 'Shoutout limit reached. Try again later.';
  end if;

  insert into public.shoutouts (candidate_id, text, submitted_by)
  values (p_candidate_id, cleaned_text, current_submitter)
  returning id into new_id;
  return new_id;
exception
  when unique_violation then
    raise exception 'You have already submitted a shoutout for this candidate.';
end;
$$;

revoke all on function public.my_vote_ids() from public, anon;
revoke all on function public.cast_vote(text) from public, anon;
revoke all on function public.submit_candidate(text, text, text) from public, anon;
revoke all on function public.submit_shoutout(text, text) from public, anon;
grant execute on function public.my_vote_ids() to authenticated;
grant execute on function public.cast_vote(text) to authenticated;
grant execute on function public.submit_candidate(text, text, text) to authenticated;
grant execute on function public.submit_shoutout(text, text) to authenticated;
