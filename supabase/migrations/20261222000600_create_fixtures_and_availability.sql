begin;

-- PBA: Stage 6C.6
-- Fixtures, calendar and availability

-- 1. FIXTURES

create table public.fixtures (
    id uuid primary key default gen_random_uuid(),

    team_id uuid not null
        references public.teams(id) on delete restrict,

    season text not null,

    opposition text not null
        check (char_length(trim(opposition)) > 0),

    fixture_type text not null
        check (char_length(trim(fixture_type)) > 0),

    location text not null
        check (location in ('home', 'away', 'neutral')),

    venue text,

    kickoff_at timestamptz not null,

    meeting_at timestamptz,

    notes text,

    status text not null default 'scheduled'
        check (status in (
            'scheduled',
            'postponed',
            'cancelled',
            'completed'
        )),

    schedule_version integer not null default 1
        check (schedule_version >= 1),

    created_by uuid
        references public.profiles(id)
        on delete set null,

    created_at timestamptz not null default now(),

    updated_at timestamptz not null default now(),

    unique (id, team_id, season),

    check (
        meeting_at is null
        or meeting_at <= kickoff_at
    )
);

-- 2. TEAM CALENDAR EVENTS

create table public.team_events (
    id uuid primary key default gen_random_uuid(),

    team_id uuid not null
        references public.teams(id) on delete restrict,

    season text not null,

    title text not null
        check (char_length(trim(title)) > 0),

    event_type text not null
        check (char_length(trim(event_type)) > 0),

    starts_at timestamptz not null,

    ends_at timestamptz,

    venue text,

    notes text,

    availability_required boolean not null default true,

    status text not null default 'scheduled'
        check (status in (
            'scheduled',
            'postponed',
            'cancelled',
            'completed'
        )),

    schedule_version integer not null default 1
        check (schedule_version >= 1),

    created_by uuid
        references public.profiles(id)
        on delete set null,

    created_at timestamptz not null default now(),

    updated_at timestamptz not null default now(),

    unique (id, team_id, season),

    check (
        ends_at is null
        or ends_at >= starts_at
    )
);

-- 3. MEMBERSHIP SCOPE CONSTRAINT

alter table public.player_memberships
add constraint player_memberships_scope_unique
unique (id, team_id, season);

-- 4. FIXTURE AVAILABILITY

create table public.fixture_availability (
    id uuid primary key default gen_random_uuid(),

    fixture_id uuid not null,

    membership_id uuid not null,

    team_id uuid not null,

    season text not null,

    response text not null
        check (response in (
            'available',
            'unavailable',
            'unsure'
        )),

    notes text,

    schedule_version integer not null
        check (schedule_version >= 1),

    responded_by uuid
        references public.profiles(id)
        on delete set null,

    responded_at timestamptz not null default now(),

    created_at timestamptz not null default now(),

    updated_at timestamptz not null default now(),

    unique (fixture_id, membership_id),

    foreign key (fixture_id, team_id, season)
        references public.fixtures(id, team_id, season)
        on delete restrict,

    foreign key (membership_id, team_id, season)
        references public.player_memberships(
            id, team_id, season
        )
        on delete restrict
);

-- 5. EVENT AVAILABILITY

create table public.event_availability (
    id uuid primary key default gen_random_uuid(),

    event_id uuid not null,

    membership_id uuid not null,

    team_id uuid not null,

    season text not null,

    response text not null
        check (response in (
            'available',
            'unavailable',
            'unsure'
        )),

    notes text,

    schedule_version integer not null
        check (schedule_version >= 1),

    responded_by uuid
        references public.profiles(id)
        on delete set null,

    responded_at timestamptz not null default now(),

    created_at timestamptz not null default now(),

    updated_at timestamptz not null default now(),

    unique (event_id, membership_id),

    foreign key (event_id, team_id, season)
        references public.team_events(id, team_id, season)
        on delete restrict,

    foreign key (membership_id, team_id, season)
        references public.player_memberships(
            id, team_id, season
        )
        on delete restrict
);

-- 6. AUTOMATIC SCHEDULE VERSION UPDATES

create function public.update_fixture_schedule_version()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
    if row(
        new.kickoff_at,
        new.meeting_at,
        new.venue,
        new.location,
        new.opposition,
        new.status
    ) is distinct from row(
        old.kickoff_at,
        old.meeting_at,
        old.venue,
        old.location,
        old.opposition,
        old.status
    ) then
        new.schedule_version := old.schedule_version + 1;
    else
        new.schedule_version := old.schedule_version;
    end if;

    return new;
end;
$$;

create function public.update_event_schedule_version()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
    if row(
        new.starts_at,
        new.ends_at,
        new.venue,
        new.status,
        new.availability_required
    ) is distinct from row(
        old.starts_at,
        old.ends_at,
        old.venue,
        old.status,
        old.availability_required
    ) then
        new.schedule_version := old.schedule_version + 1;
    else
        new.schedule_version := old.schedule_version;
    end if;

    return new;
end;
$$;

create trigger fixtures_schedule_version
before update on public.fixtures
for each row
execute function public.update_fixture_schedule_version();

create trigger team_events_schedule_version
before update on public.team_events
for each row
execute function public.update_event_schedule_version();

-- 7. DATABASE INDEXES

create index fixtures_team_date_idx
on public.fixtures(team_id, season, kickoff_at);

create index team_events_team_date_idx
on public.team_events(team_id, season, starts_at);

create index fixture_availability_membership_idx
on public.fixture_availability(membership_id);

create index event_availability_membership_idx
on public.event_availability(membership_id);

-- 8. ENABLE ROW LEVEL SECURITY

alter table public.fixtures
enable row level security;

alter table public.team_events
enable row level security;

alter table public.fixture_availability
enable row level security;

alter table public.event_availability
enable row level security;

-- 9. RESTRICT DIRECT CLIENT ACCESS

revoke all on
    public.fixtures,
    public.team_events,
    public.fixture_availability,
    public.event_availability
from public, anon, authenticated;

-- 10. AUTOMATIC UPDATE TIMESTAMPS

create trigger fixtures_updated_at
before update on public.fixtures
for each row
execute function public.set_profile_updated_at();

create trigger team_events_updated_at
before update on public.team_events
for each row
execute function public.set_profile_updated_at();

create trigger fixture_availability_updated_at
before update on public.fixture_availability
for each row
execute function public.set_profile_updated_at();

create trigger event_availability_updated_at
before update on public.event_availability
for each row
execute function public.set_profile_updated_at();

commit;