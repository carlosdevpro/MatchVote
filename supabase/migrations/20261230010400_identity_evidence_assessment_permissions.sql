begin;

grant insert
on table public.pba_identity_evidence_assessments
to service_role;

grant select
on table public.pba_identity_evidence_assessments
to service_role;

commit;
