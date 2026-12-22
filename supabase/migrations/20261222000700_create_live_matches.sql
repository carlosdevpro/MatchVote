begin;

-- PBA: Stage 6C.7
-- Live matches, matchday squads and match events

-- 1. LIVE MATCHES

create table public.live_matches (
    id uuid primary key default gen_random_uuid(),

    fixture_id uuid not null unique,

    team_id uuid not null,

    season text not null,

    team_name text not null,

    opposition text not null,

    fixture_schedule_version integer not null
        check (fixture_schedule_version >= 1),

    status text not null default 'preparing'
        check (status in (
            'preparing',
            'in_progress',
            'interval',
            'completed',
            'abandoned'
        )),

    number_of_periods integer not null default 2
        check (number_of_periods between 1 and 4),

    minutes_per_period integer not null default 30
        check (minutes_per_period between 1 and 90),

    current_period integer not null default 1,

    clock_status text not null default 'not_started'
        check (clock_status in (
            'not_started',
            'running',
            'paused',
            'finished'
        )),

    elapsed_seconds integer not null default 0
        check (elapsed_seconds >= 0),

    running_since timestamptz,

    started_at timestamptz,

    completed_at timestamptz,

    created_by uuid
        references public.profiles(id)
        on delete set null,

    created_at timestamptz not null default now(),

    updated_at timestamptz not null default now(),

    unique (id, team_id, season),

    foreign key (fixture_id, team_id, season)
        references public.fixtures(id, team_id, season)
        on delete restrict,

    check (
        current_period between 1 and number_of_periods
    ),

    check (
        (clock_status = 'running')
        = (running_since is not null)
    ),

    check (
        status <> 'completed'
        or completed_at is not null
    )
);

-- 2. MATCHDAY SQUADS

create table public.match_squad_players (
    id uuid primary key default gen_random_uuid(),

    match_id uuid not null,

    membership_id uuid not null,

    team_id uuid not null,

    season text not null,

    first_name text not null,

    last_name text not null,

    shirt_number integer
        check (shirt_number between 0 and 999),

    position text,

    availability_at_selection text
        check (availability_at_selection in (
            'available',
            'unavailable',
            'unsure',
            'no_response'
        )),

    selected_at timestamptz not null default now(),

    selected_by uuid
        references public.profiles(id)
        on delete set null,

    removed_at timestamptz,

    removed_by uuid
        references public.profiles(id)
        on delete set null,

    created_at timestamptz not null default now(),

    updated_at timestamptz not null default now(),

    unique (match_id, membership_id),

    foreign key (match_id, team_id, season)
        references public.live_matches(
            id, team_id, season
        )
        on delete restrict,

    foreign key (membership_id, team_id, season)
        references public.player_memberships(
            id, team_id, season
        )
        on delete restrict
);

-- 3. MATCH PERIOD HISTORY

create table public.match_periods (
    id uuid primary key default gen_random_uuid(),

    match_id uuid not null
        references public.live_matches(id)
        on delete restrict,

    period_number integer not null
        check (period_number between 1 and 4),

    scheduled_seconds integer not null
        check (scheduled_seconds > 0),

    actual_elapsed_seconds integer
        check (actual_elapsed_seconds >= 0),

    started_at timestamptz,

    ended_at timestamptz,

    created_at timestamptz not null default now(),

    updated_at timestamptz not null default now(),

    unique (match_id, period_number),

    check (
        ended_at is null
        or (
            started_at is not null
            and ended_at >= started_at
        )
    )
);

-- 4. MATCH EVENTS

create table public.match_events (
    id uuid primary key default gen_random_uuid(),

    match_id uuid not null
        references public.live_matches(id)
        on delete restrict,

    event_type text not null
        check (event_type in (
            'goal',
            'opposition_goal',
            'penalty_scored',
            'penalty_missed',
            'opposition_penalty_scored',
            'opposition_penalty_missed',
            'own_goal',
            'opposition_own_goal',
            'yellow_card',
            'second_yellow_card',
            'red_card',
            'opposition_yellow_card',
            'opposition_second_yellow_card',
            'opposition_red_card',
            'injury',
            'note'
        )),

    period integer not null
        check (period between 1 and 4),

    elapsed_seconds integer not null
        check (elapsed_seconds >= 0),

    player_membership_id uuid,

    assist_membership_id uuid,

    notes text,

    status text not null default 'active'
        check (status in ('active', 'voided')),

    created_by uuid
        references public.profiles(id)
        on delete set null,

    updated_by uuid
        references public.profiles(id)
        on delete set null,

    voided_by uuid
        references public.profiles(id)
        on delete set null,

    voided_at timestamptz,

    created_at timestamptz not null default now(),

    updated_at timestamptz not null default now(),

    foreign key (match_id, player_membership_id)
        references public.match_squad_players(
            match_id, membership_id
        )
        on delete restrict,

    foreign key (match_id, assist_membership_id)
        references public.match_squad_players(
            match_id, membership_id
        )
        on delete restrict,

    check (
        assist_membership_id is null
        or (
            event_type = 'goal'
            and player_membership_id is not null
            and assist_membership_id <> player_membership_id
        )
    ),

    check (
        event_type not in (
            'goal',
            'penalty_scored',
            'penalty_missed',
            'own_goal',
            'yellow_card',
            'second_yellow_card',
            'red_card'
        )
        or player_membership_id is not null
    ),

    check (
        event_type not like 'opposition_%'
        or player_membership_id is null
    ),

    check (
        status <> 'voided'
        or voided_at is not null
    )
);

-- 5. DATABASE INDEXES

create index live_matches_team_season_idx
on public.live_matches(team_id, season, status);

create index match_squad_membership_idx
on public.match_squad_players(membership_id);

create index match_events_timeline_idx
on public.match_events(
    match_id, period, elapsed_seconds, created_at
);

create index match_events_player_idx
on public.match_events(player_membership_id);

create index match_events_assist_idx
on public.match_events(assist_membership_id);

-- 6. ENABLE ROW LEVEL SECURITY

alter table public.live_matches
enable row level security;

alter table public.match_squad_players
enable row level security;

alter table public.match_periods
enable row level security;

alter table public.match_events
enable row level security;

-- 7. RESTRICT DIRECT CLIENT ACCESS

revoke all on
    public.live_matches,
    public.match_squad_players,
    public.match_periods,
    public.match_events
from public, anon, authenticated;

-- 8. AUTOMATIC UPDATE TIMESTAMPS

create trigger live_matches_updated_at
before update on public.live_matches
for each row
execute function public.set_profile_updated_at();

create trigger match_squad_players_updated_at
before update on public.match_squad_players
for each row
execute function public.set_profile_updated_at();

create trigger match_periods_updated_at
before update on public.match_periods
for each row
execute function public.set_profile_updated_at();

create trigger match_events_updated_at
before update on public.match_events
for each row
execute function public.set_profile_updated_at();

commit;