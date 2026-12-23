begin;

create table public.player_identity_reconciliations (
    id uuid primary key default gen_random_uuid(),

    provisional_player_id uuid not null
        references public.player_identities(id)
        on delete restrict,

    permanent_player_id uuid not null
        references public.player_identities(id)
        on delete restrict,

    membership_id uuid not null
        references public.player_memberships(id)
        on delete restrict,

    invitation_id uuid not null unique
        references public.player_account_invitations(id)
        on delete restrict,

    reconciled_by uuid not null
        references public.profiles(id)
        on delete restrict,

    created_at timestamptz not null default now(),

    constraint different_player_identities
        check (
            provisional_player_id <> permanent_player_id
        )
);

create index player_reconciliations_provisional_idx
    on public.player_identity_reconciliations
    (provisional_player_id);

create index player_reconciliations_permanent_idx
    on public.player_identity_reconciliations
    (permanent_player_id);

create index player_reconciliations_membership_idx
    on public.player_identity_reconciliations
    (membership_id);

alter table public.player_identity_reconciliations
    enable row level security;

revoke all on table
    public.player_identity_reconciliations
from public, anon, authenticated;

commit;
