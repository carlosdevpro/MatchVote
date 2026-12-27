begin;

grant select, update
on table public.pba_identity_evidence
to service_role;

grant insert
on table public.pba_identity_evidence_audit
to service_role;

commit;
