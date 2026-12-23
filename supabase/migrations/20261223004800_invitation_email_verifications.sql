begin;

create table public.invitation_email_verifications (
    id uuid primary key default gen_random_uuid(),

    team_invitation_id uuid
        references public.team_player_invitations(id)
        on delete cascade,

    player_invitation_id uuid
        references public.player_account_invitations(id)
        on delete cascade,

    recipient_user_id uuid not null
        references public.profiles(id)
        on delete cascade,

    recipient_email text not null,

    code_hash text not null
        check (code_hash ~ '^[0-9a-f]{64}$'),

    failed_attempts integer not null default 0
        check (failed_attempts between 0 and 5),

    created_at timestamptz not null default now(),

    expires_at timestamptz not null
        default (now() + interval '10 minutes'),

    verified_at timestamptz,

    invalidated_at timestamptz,

    check (
        num_nonnulls(
            team_invitation_id,
            player_invitation_id
        ) = 1
    ),

    check (
        recipient_email = lower(trim(recipient_email))
        and char_length(recipient_email) between 3 and 254
    ),

    check (expires_at > created_at),

    check (
        expires_at <= created_at + interval '10 minutes'
    ),

    check (
        verified_at is null
        or (
            verified_at >= created_at
            and verified_at < expires_at
            and failed_attempts < 5
        )
    )
);

create unique index invitation_verification_team_active
on public.invitation_email_verifications (
    team_invitation_id
)
where team_invitation_id is not null
and invalidated_at is null;

create unique index invitation_verification_player_active
on public.invitation_email_verifications (
    player_invitation_id
)
where player_invitation_id is not null
and invalidated_at is null;

create index invitation_verification_recipient
on public.invitation_email_verifications (
    recipient_user_id,
    created_at
);

alter table public.invitation_email_verifications
enable row level security;

revoke all on public.invitation_email_verifications
from public, anon, authenticated;

notify pgrst, 'reload schema';

commit;
