begin;

create table public.invitation_verification_limits (
    recipient_user_id uuid primary key
        references public.profiles(id)
        on delete cascade,

    window_started_at timestamptz not null default now(),

    codes_requested integer not null default 0
        check (codes_requested between 0 and 5),

    failed_attempts integer not null default 0
        check (failed_attempts between 0 and 5),

    last_requested_at timestamptz,

    updated_at timestamptz not null default now()
);

alter table public.invitation_verification_limits
enable row level security;

revoke all on public.invitation_verification_limits
from public, anon, authenticated;

create index invitation_verification_recipient_history
on public.invitation_email_verifications (
    recipient_user_id,
    created_at desc
);

-- Temporarily disable existing acceptance routes
-- until email verification is enforced.

revoke execute on function
    public.accept_development_player_invitation(text)
from public, anon, authenticated;

revoke execute on function
    public.reconcile_development_player_invitation(text, uuid)
from public, anon, authenticated;

notify pgrst, 'reload schema';

commit;
