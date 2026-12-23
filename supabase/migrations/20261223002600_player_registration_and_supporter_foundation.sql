begin;

-- ==========================================
-- 1. PLAYER REGISTRATION STATUS
-- ==========================================

alter table public.player_identities
add column registration_status text
not null default 'pending';

alter table public.player_identities
add column registration_verified_at timestamptz;

alter table public.player_identities
add constraint player_registration_status_check
check (
    registration_status in (
        'pending',
        'verified',
        'review_required'
    )
);

-- Permanent numbers will be issued during
-- the verified registration process.

alter table public.player_identities
alter column registration_number drop not null;

alter table public.player_identities
alter column registration_number drop default;

alter table public.player_identities
add constraint player_registration_verified_check
check (
    registration_status <> 'verified'
    or (
        registration_number is not null
        and registration_verified_at is not null
    )
);

-- ==========================================
-- 2. JUNIOR PLAYER RELATIONSHIPS
-- ==========================================

alter table public.player_account_links
drop constraint player_account_links_relationship_check;

alter table public.player_account_links
add constraint player_account_links_relationship_check
check (
    relationship in (
        'self',
        'parent',
        'guardian',
        'junior'
    )
);

alter table public.player_account_links
add column authorised_by_link_id uuid
references public.player_account_links(id)
on delete restrict;

alter table public.player_account_links
add constraint junior_account_authorisation_check
check (
    relationship <> 'junior'
    or authorised_by_link_id is not null
);

-- ==========================================
-- 3. TEAM SUPPORTER RELATIONSHIPS
-- ==========================================

create table public.team_supporter_links (
    id uuid primary key default gen_random_uuid(),

    team_id uuid not null
        references public.teams(id)
        on delete restrict,

    user_id uuid not null
        references public.profiles(id)
        on delete cascade,

    player_id uuid
        references public.player_identities(id)
        on delete restrict,

    relationship text not null,

    relationship_details text,

    status text not null default 'pending',

    approved_by uuid
        references public.profiles(id)
        on delete set null,

    approved_at timestamptz,

    revoked_at timestamptz,

    created_at timestamptz not null default now(),

    updated_at timestamptz not null default now(),

    constraint supporter_relationship_check
    check (
        relationship in (
            'parent',
            'guardian',
            'grandparent',
            'sibling',
            'other_family',
            'family_friend',
            'general_supporter',
            'other'
        )
    ),

    constraint supporter_status_check
    check (
        status in (
            'pending',
            'active',
            'rejected',
            'revoked',
            'withdrawn'
        )
    ),

    constraint supporter_player_scope_check
    check (
        (
            relationship = 'general_supporter'
            and player_id is null
        )
        or (
            relationship <> 'general_supporter'
            and player_id is not null
        )
    ),

    constraint supporter_other_details_check
    check (
        relationship <> 'other'
        or nullif(trim(relationship_details), '') is not null
    ),

    constraint supporter_details_length_check
    check (
        relationship_details is null
        or char_length(relationship_details) <= 200
    ),

    constraint supporter_approval_check
    check (
        status <> 'active'
        or approved_at is not null
    ),

    constraint supporter_revocation_check
    check (
        status <> 'revoked'
        or revoked_at is not null
    )
);

-- One relationship per account, team and player.

create unique index team_supporter_player_unique
on public.team_supporter_links (
    team_id,
    user_id,
    player_id
)
where player_id is not null;

-- One general supporter relationship per team.

create unique index team_supporter_general_unique
on public.team_supporter_links (
    team_id,
    user_id
)
where player_id is null;

-- Support manager filtering and account lookups.

create index team_supporter_team_status_idx
on public.team_supporter_links (
    team_id,
    status
);

create index team_supporter_player_idx
on public.team_supporter_links (
    player_id
);

create index team_supporter_user_idx
on public.team_supporter_links (
    user_id,
    status
);

-- ==========================================
-- 4. SECURITY FOUNDATION
-- ==========================================

alter table public.team_supporter_links
enable row level security;

revoke all on public.team_supporter_links
from public, anon, authenticated;

-- Access will be provided through controlled
-- functions in subsequent migrations.

commit;