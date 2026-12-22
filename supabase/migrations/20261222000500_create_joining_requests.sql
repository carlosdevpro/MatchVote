begin;

-- PBA: Stage 6C.5
-- Joining requests and approvals

-- 1. TEAM STAFF JOINING REQUESTS

create table public.team_staff_requests (
    id uuid primary key default gen_random_uuid(),

    team_id uuid not null
        references public.teams(id) on delete restrict,

    requested_by uuid not null
        references public.profiles(id) on delete restrict,

    requested_role text not null
        check (requested_role in (
            'manager',
            'assistant_manager'
        )),

    status text not null default 'pending'
        check (status in (
            'pending',
            'approved',
            'rejected',
            'withdrawn'
        )),

    reviewed_by uuid
        references public.profiles(id) on delete set null,

    reviewed_at timestamptz,

    withdrawn_at timestamptz,

    created_at timestamptz not null default now(),

    updated_at timestamptz not null default now(),

    check (
        status not in ('approved', 'rejected')
        or reviewed_at is not null
    ),

    check (
        status <> 'withdrawn'
        or withdrawn_at is not null
    )
);

-- 2. PLAYER MEMBERSHIP REQUESTS

create table public.player_membership_requests (
    id uuid primary key default gen_random_uuid(),

    player_id uuid not null
        references public.player_identities(id)
        on delete restrict,

    team_id uuid not null
        references public.teams(id) on delete restrict,

    season text not null
        check (char_length(trim(season)) > 0),

    requested_by uuid not null
        references public.profiles(id) on delete restrict,

    request_direction text not null
        check (request_direction in (
            'account_to_team',
            'team_to_account'
        )),

    status text not null default 'pending'
        check (status in (
            'pending',
            'approved',
            'rejected',
            'withdrawn'
        )),

    reviewed_by uuid
        references public.profiles(id) on delete set null,

    reviewed_at timestamptz,

    withdrawn_at timestamptz,

    created_at timestamptz not null default now(),

    updated_at timestamptz not null default now(),

    check (
        status not in ('approved', 'rejected')
        or reviewed_at is not null
    ),

    check (
        status <> 'withdrawn'
        or withdrawn_at is not null
    )
);

-- 3. PLAYER ACCOUNT LINK REQUESTS

create table public.player_link_requests (
    id uuid primary key default gen_random_uuid(),

    player_id uuid not null
        references public.player_identities(id)
        on delete restrict,

    requested_by uuid not null
        references public.profiles(id) on delete restrict,

    relationship text not null
        check (relationship in (
            'self',
            'parent',
            'guardian'
        )),

    status text not null default 'pending'
        check (status in (
            'pending',
            'approved',
            'rejected',
            'withdrawn'
        )),

    reviewed_by uuid
        references public.profiles(id) on delete set null,

    reviewed_at timestamptz,

    withdrawn_at timestamptz,

    created_at timestamptz not null default now(),

    updated_at timestamptz not null default now(),

    check (
        status not in ('approved', 'rejected')
        or reviewed_at is not null
    ),

    check (
        status <> 'withdrawn'
        or withdrawn_at is not null
    )
);

-- 4. PREVENT DUPLICATE PENDING REQUESTS

create unique index team_staff_pending_request_idx
on public.team_staff_requests(team_id, requested_by)
where status = 'pending';

create unique index player_membership_pending_request_idx
on public.player_membership_requests(
    player_id, team_id, season
)
where status = 'pending';

create unique index player_link_pending_request_idx
on public.player_link_requests(player_id, requested_by)
where status = 'pending';

-- 5. REQUEST LOOKUP INDEXES

create index team_staff_requests_user_idx
on public.team_staff_requests(requested_by, status);

create index player_membership_requests_team_idx
on public.player_membership_requests(team_id, status);

create index player_membership_requests_player_idx
on public.player_membership_requests(player_id, status);

create index player_link_requests_user_idx
on public.player_link_requests(requested_by, status);

-- 6. ENABLE ROW LEVEL SECURITY

alter table public.team_staff_requests
enable row level security;

alter table public.player_membership_requests
enable row level security;

alter table public.player_link_requests
enable row level security;

-- 7. RESTRICT DIRECT CLIENT ACCESS

revoke all on
    public.team_staff_requests,
    public.player_membership_requests,
    public.player_link_requests
from public, anon, authenticated;

-- 8. AUTOMATIC UPDATE TIMESTAMPS

create trigger team_staff_requests_updated_at
before update on public.team_staff_requests
for each row
execute function public.set_profile_updated_at();

create trigger player_membership_requests_updated_at
before update on public.player_membership_requests
for each row
execute function public.set_profile_updated_at();

create trigger player_link_requests_updated_at
before update on public.player_link_requests
for each row
execute function public.set_profile_updated_at();

commit;