begin;

-- PBA: Stage 6C.8
-- Match voting, season voting and awards

-- 1. MATCH VOTING SESSIONS

create table public.match_voting_sessions (
    id uuid primary key default gen_random_uuid(),

    match_id uuid not null unique
        references public.live_matches(id)
        on delete restrict,

    status text not null default 'waiting'
        check (status in (
            'waiting',
            'open',
            'closed',
            'published',
            'cancelled'
        )),

    opened_at timestamptz,

    closed_at timestamptz,

    published_at timestamptz,

    opened_by uuid references public.profiles(id)
        on delete set null,

    closed_by uuid references public.profiles(id)
        on delete set null,

    published_by uuid references public.profiles(id)
        on delete set null,

    manager_award_membership_id uuid,

    created_at timestamptz not null default now(),

    updated_at timestamptz not null default now(),

    unique (id, match_id),

    foreign key (
        match_id,
        manager_award_membership_id
    )
        references public.match_squad_players(
            match_id, membership_id
        )
        on delete restrict,

    check (
        status <> 'published'
        or (
            published_at is not null
            and closed_at is not null
            and manager_award_membership_id is not null
        )
    )
);

-- 2. MATCH VOTING CANDIDATES

create table public.match_voting_candidates (
    session_id uuid not null,

    match_id uuid not null,

    membership_id uuid not null,

    created_at timestamptz not null default now(),

    primary key (session_id, membership_id),

    foreign key (session_id, match_id)
        references public.match_voting_sessions(
            id, match_id
        )
        on delete restrict,

    foreign key (match_id, membership_id)
        references public.match_squad_players(
            match_id, membership_id
        )
        on delete restrict
);

-- 3. MATCH VOTES

create table public.match_votes (
    id uuid primary key default gen_random_uuid(),

    session_id uuid not null
        references public.match_voting_sessions(id)
        on delete restrict,

    voter_account_id uuid
        references public.profiles(id)
        on delete set null,

    candidate_membership_id uuid not null,

    submitted_at timestamptz not null default now(),

    unique (session_id, voter_account_id),

    foreign key (
        session_id,
        candidate_membership_id
    )
        references public.match_voting_candidates(
            session_id, membership_id
        )
        on delete restrict
);

-- 4. SEASON VOTING SESSIONS

create table public.season_voting_sessions (
    id uuid primary key default gen_random_uuid(),

    team_id uuid not null
        references public.teams(id)
        on delete restrict,

    season text not null,

    status text not null default 'waiting'
        check (status in (
            'waiting',
            'open',
            'closed',
            'published',
            'cancelled'
        )),

    allow_self_vote boolean not null default false,

    opened_at timestamptz,

    closed_at timestamptz,

    published_at timestamptz,

    created_by uuid
        references public.profiles(id)
        on delete set null,

    created_at timestamptz not null default now(),

    updated_at timestamptz not null default now(),

    unique (team_id, season),

    unique (id, team_id, season),

    check (
        status <> 'published'
        or (
            closed_at is not null
            and published_at is not null
        )
    )
);

-- 5. SEASON VOTING CANDIDATES

create table public.season_voting_candidates (
    session_id uuid not null,

    membership_id uuid not null,

    team_id uuid not null,

    season text not null,

    created_at timestamptz not null default now(),

    primary key (session_id, membership_id),

    foreign key (session_id, team_id, season)
        references public.season_voting_sessions(
            id, team_id, season
        )
        on delete restrict,

    foreign key (membership_id, team_id, season)
        references public.player_memberships(
            id, team_id, season
        )
        on delete restrict
);

-- 6. SEASON VOTES

create table public.season_votes (
    id uuid primary key default gen_random_uuid(),

    session_id uuid not null,

    team_id uuid not null,

    season text not null,

    voter_membership_id uuid not null,

    candidate_membership_id uuid not null,

    submitted_by uuid
        references public.profiles(id)
        on delete set null,

    submitted_at timestamptz not null default now(),

    unique (session_id, voter_membership_id),

    foreign key (session_id, team_id, season)
        references public.season_voting_sessions(
            id, team_id, season
        )
        on delete restrict,

    foreign key (
        voter_membership_id,
        team_id,
        season
    )
        references public.player_memberships(
            id, team_id, season
        )
        on delete restrict,

    foreign key (
        session_id,
        candidate_membership_id
    )
        references public.season_voting_candidates(
            session_id, membership_id
        )
        on delete restrict
);

-- 7. SEASON AWARDS

create table public.season_awards (
    id uuid primary key default gen_random_uuid(),

    team_id uuid not null
        references public.teams(id)
        on delete restrict,

    season text not null,

    award_type text not null
        check (award_type in (
            'players_player_of_season',
            'managers_player_of_season',
            'most_improved_player',
            'golden_boot',
            'playmaker',
            'most_season_votes',
            'most_players_player_awards',
            'most_managers_player_awards',
            'custom'
        )),

    title text not null
        check (char_length(trim(title)) > 0),

    selection_method text not null
        check (selection_method in (
            'voting',
            'automatic',
            'manual'
        )),

    status text not null default 'draft'
        check (status in (
            'draft',
            'published',
            'archived'
        )),

    published_at timestamptz,

    created_by uuid
        references public.profiles(id)
        on delete set null,

    created_at timestamptz not null default now(),

    updated_at timestamptz not null default now(),

    unique (id, team_id, season),

    check (
        status <> 'published'
        or published_at is not null
    )
);

-- One standard award of each type per season

create unique index season_standard_award_idx
on public.season_awards(
    team_id, season, award_type
)
where award_type <> 'custom';

-- 8. SEASON AWARD WINNERS

create table public.season_award_winners (
    id uuid primary key default gen_random_uuid(),

    award_id uuid not null,

    membership_id uuid not null,

    team_id uuid not null,

    season text not null,

    winning_value numeric,

    selected_by uuid
        references public.profiles(id)
        on delete set null,

    created_at timestamptz not null default now(),

    unique (award_id, membership_id),

    foreign key (award_id, team_id, season)
        references public.season_awards(
            id, team_id, season
        )
        on delete restrict,

    foreign key (membership_id, team_id, season)
        references public.player_memberships(
            id, team_id, season
        )
        on delete restrict
);

-- 9. DATABASE INDEXES

create index match_votes_candidate_idx
on public.match_votes(
    session_id, candidate_membership_id
);

create index season_votes_candidate_idx
on public.season_votes(
    session_id, candidate_membership_id
);

create index season_awards_team_idx
on public.season_awards(team_id, season, status);

create index season_award_winners_membership_idx
on public.season_award_winners(membership_id);

-- 10. ENABLE ROW LEVEL SECURITY

alter table public.match_voting_sessions
enable row level security;

alter table public.match_voting_candidates
enable row level security;

alter table public.match_votes
enable row level security;

alter table public.season_voting_sessions
enable row level security;

alter table public.season_voting_candidates
enable row level security;

alter table public.season_votes
enable row level security;

alter table public.season_awards
enable row level security;

alter table public.season_award_winners
enable row level security;

-- 11. RESTRICT DIRECT CLIENT ACCESS

revoke all on
    public.match_voting_sessions,
    public.match_voting_candidates,
    public.match_votes,
    public.season_voting_sessions,
    public.season_voting_candidates,
    public.season_votes,
    public.season_awards,
    public.season_award_winners
from public, anon, authenticated;

-- 12. AUTOMATIC UPDATE TIMESTAMPS

create trigger match_voting_sessions_updated_at
before update on public.match_voting_sessions
for each row
execute function public.set_profile_updated_at();

create trigger season_voting_sessions_updated_at
before update on public.season_voting_sessions
for each row
execute function public.set_profile_updated_at();

create trigger season_awards_updated_at
before update on public.season_awards
for each row
execute function public.set_profile_updated_at();

commit;