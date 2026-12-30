begin;

create table public.pba_identity_evidence_assessments (
    id uuid primary key default gen_random_uuid(),

    evidence_id uuid not null
        references public.pba_identity_evidence(id)
        on delete restrict,

    reviewed_by uuid not null
        references public.player_registration_reviewers(user_id)
        on delete restrict,

    decision text not null
        check (decision in ('accepted', 'rejected')),

    assessment_mode text not null
        check (
            assessment_mode in (
                'fictional_test',
                'operational'
            )
        ),

    created_at timestamptz not null default now()
);

create index pba_evidence_assessment_history_idx
on public.pba_identity_evidence_assessments (
    evidence_id,
    created_at desc
);

alter table public.pba_identity_evidence_assessments
enable row level security;

revoke all
on table public.pba_identity_evidence_assessments
from public, anon, authenticated;

create trigger protect_pba_evidence_assessment_history
before update or delete or truncate
on public.pba_identity_evidence_assessments
for each statement
execute function public.protect_pba_identity_evidence_audit();

commit;
