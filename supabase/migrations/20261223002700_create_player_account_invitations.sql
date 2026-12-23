begin;

create table public.player_account_invitations (
    id uuid primary key default gen_random_uuid(),

    player_id uuid not null
        references public.player_identities(id)
        on delete restrict,

    team_id uuid
        references public.teams(id)
        on delete restrict,

    invited_email text not null,

    relationship text not null,

    invited_by uuid not null
        references public.profiles(id)
        on delete restrict,

    authorising_link_id uuid
        references public.player_account_links(id)
        on delete restrict,

    token_hash text not null unique,

    status text not null default 'pending',

    expires_at timestamptz not null
        default (now() + interval '7 days'),

    accepted_by uuid
        references public.profiles(id)
        on delete set null,

    accepted_at timestamptz,

    revoked_at timestamptz,

    created_at timestamptz not null default now(),

    updated_at timestamptz not null default now(),

    constraint player_invitation_relationship_check
    check (
        relationship in (
            'self',
            'parent',
            'guardian',
            'junior'
        )
    ),

    constraint player_invitation_status_check
    check (
        status in (
            'pending',
            'accepted',
            'expired',
            'revoked',
            'declined'
        )
    ),

    constraint player_invitation_email_check
    check (
        invited_email = lower(trim(invited_email))
        and char_length(invited_email) between 3 and 254
        and position('@' in invited_email) > 1
    ),

    constraint player_invitation_token_check
    check (
        token_hash ~ '^[a-f0-9]{64}$'
    ),

    constraint player_invitation_authority_check
    check (
        (
            relationship = 'junior'
            and authorising_link_id is not null
        )
        or (
            relationship <> 'junior'
            and team_id is not null
        )
    ),

    constraint player_invitation_expiry_check
    check (
        expires_at > created_at
    ),

    constraint player_invitation_acceptance_check
    check (
        status <> 'accepted'
        or accepted_at is not null
    ),

    constraint player_invitation_revocation_check
    check (
        status <> 'revoked'
        or revoked_at is not null
    )
);

create unique index player_invitation_pending_unique
on public.player_account_invitations (
    player_id,
    invited_email,
    relationship
)
where status = 'pending';

create index player_invitation_player_idx
on public.player_account_invitations (
    player_id,
    status
);

create index player_invitation_email_idx
on public.player_account_invitations (
    invited_email,
    status
);

create index player_invitation_expiry_idx
on public.player_account_invitations (
    expires_at
)
where status = 'pending';

create index player_invitation_sender_idx
on public.player_account_invitations (
    invited_by,
    status
);

alter table public.player_account_invitations
enable row level security;

revoke all on public.player_account_invitations
from public, anon, authenticated;

commit;