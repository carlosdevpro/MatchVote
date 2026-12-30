begin;

create table public.pba_registration_approval_history (
    id uuid primary key default gen_random_uuid(),

    player_registration_review_id uuid
        references public.player_registration_reviews(id)
        on delete restrict,

    team_invitation_identity_review_id uuid
        references public.team_invitation_identity_reviews(id)
        on delete restrict,

    approved_by uuid not null
        references public.player_registration_reviewers(user_id)
        on delete restrict,

    approval_method text not null
        check (
            approval_method in (
                'document_based',
                'direct_administrator'
            )
        ),

    approval_reason text,

    created_at timestamptz not null default now(),

    constraint pba_approval_single_application
        check (
            num_nonnulls(
                player_registration_review_id,
                team_invitation_identity_review_id
            ) = 1
        ),

    constraint pba_direct_approval_reason
        check (
            approval_method <> 'direct_administrator'
            or (
                approval_reason is not null
                and char_length(btrim(approval_reason))
                    between 5 and 1000
            )
        ),

    unique (player_registration_review_id),
    unique (team_invitation_identity_review_id)
);

alter table public.pba_registration_approval_history
enable row level security;

revoke all
on table public.pba_registration_approval_history
from public, anon, authenticated;

create trigger protect_pba_registration_approval_history
before update or delete or truncate
on public.pba_registration_approval_history
for each statement
execute function public.protect_pba_identity_evidence_audit();

commit;
