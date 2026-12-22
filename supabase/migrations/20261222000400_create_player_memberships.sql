begin;

-- PBA: Stage 6C.4
-- Player memberships and authorised account relationships

-- 1. PLAYER MEMBERSHIPS

create table public.player_memberships (
    id uuid primary key default gen_random_uuid(),

    player_id uuid not null
        references public.player_identities(id)
        on delete restrict,

    team_id uuid not null
        references public.teams(id)
        on delete restrict,

    season text not null
        check (char_length(trim(season)) > 0),

    shirt_number integer
        check (shirt_number between 0 and 999),

    position text,

    status text not null default 'pending'
        check (status in (
            'pending',
            'active',
            'archived',
            'rejected',
            'withdrawn'
        )),

    origin text not null
        check (origin in ('direct', 'request')),

    joined_at timestamptz,

    left_at timestamptz,

    created_by uuid
        references public.profiles(id)
        on delete set null,

    created_at timestamptz not null default now(),

    updated_at timestamptz not null default now(),

    unique (player_id, team_id, season),

    check (
        left_at is null
        or (
            joined_at is not null
            and left_at >= joined_at
        )
    )
);

-- 2. PLAYER ACCOUNT RELATIONSHIPS

create table public.player_account_links (
    id uuid primary key default gen_random_uuid(),

    player_id uuid not null
        references public.player_identities(id)
        on delete restrict,

    user_id uuid not null
        references public.profiles(id)
        on delete cascade,

    relationship text not null
        check (relationship in (
            'self',
            'parent',
            'guardian'
        )),

    status text not null default 'pending'
        check (status in (
            'pending',
            'active',
            'revoked'
        )),

    approved_by uuid
        references public.profiles(id)
        on delete set null,

    approved_at timestamptz,

    revoked_at timestamptz,

    created_at timestamptz not null default now(),

    updated_at timestamptz not null default now(),

    unique (player_id, user_id),

    check (
        status <> 'active'
        or approved_at is not null
    ),

    check (
        status <> 'revoked'
        or revoked_at is not null
    )
);

-- 3. DATABASE INDEXES

create index player_memberships_team_season_idx
on public.player_memberships(team_id, season, status);

create index player_account_links_user_idx
on public.player_account_links(user_id, status);

-- Only one active self-account per player

create unique index player_single_active_self_idx
on public.player_account_links(player_id)
where relationship = 'self'
and status = 'active';

-- 4. ENABLE ROW LEVEL SECURITY

alter table public.player_memberships
enable row level security;

alter table public.player_account_links
enable row level security;

-- 5. RESTRICT DIRECT CLIENT ACCESS

revoke all on
    public.player_memberships,
    public.player_account_links
from public, anon, authenticated;

-- 6. AUTOMATIC UPDATE TIMESTAMPS

create trigger player_memberships_updated_at
before update on public.player_memberships
for each row
execute function public.set_profile_updated_at();

create trigger player_account_links_updated_at
before update on public.player_account_links
for each row
execute function public.set_profile_updated_at();

commit;