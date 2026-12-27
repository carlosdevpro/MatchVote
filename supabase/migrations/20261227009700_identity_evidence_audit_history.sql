begin;

create table public.pba_identity_evidence_audit (
    id uuid primary key default gen_random_uuid(),

    evidence_id uuid not null
        references public.pba_identity_evidence(id)
        on delete restrict,

    actor_user_id uuid
        references public.profiles(id)
        on delete restrict,

    actor_type text not null
        check (
            actor_type in (
                'applicant',
                'reviewer',
                'system'
            )
        ),

    event_type text not null
        check (
            event_type in (
                'upload_requested',
                'upload_completed',
                'upload_failed',
                'security_check_passed',
                'security_check_failed',
                'view_authorised',
                'view_denied',
                'document_accepted',
                'document_rejected',
                'deletion_requested',
                'deletion_completed',
                'deletion_failed'
            )
        ),

    created_at timestamptz not null default now(),

    constraint pba_identity_evidence_audit_actor
        check (
            actor_type = 'system'
            or actor_user_id is not null
        )
);

create index pba_identity_evidence_audit_evidence_idx
on public.pba_identity_evidence_audit (
    evidence_id,
    created_at
);

create index pba_identity_evidence_audit_actor_idx
on public.pba_identity_evidence_audit (
    actor_user_id,
    created_at
);

alter table public.pba_identity_evidence_audit
enable row level security;

revoke all on table public.pba_identity_evidence_audit
from public, anon, authenticated;

create function public.protect_pba_identity_evidence_audit()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
    raise exception
        'Identity evidence audit records must be preserved.';

    return null;
end;
$$;

create trigger protect_pba_identity_evidence_audit_history
before update or delete or truncate
on public.pba_identity_evidence_audit
for each statement
execute function public.protect_pba_identity_evidence_audit();

revoke all on function
    public.protect_pba_identity_evidence_audit()
from public, anon, authenticated;

commit;
