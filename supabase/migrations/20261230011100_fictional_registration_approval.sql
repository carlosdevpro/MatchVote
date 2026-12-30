begin;

-- Reconstructed from applied SQL in development conversation.
create function public.approve_pba_test_registration(p_review_id uuid,p_review_type text,p_reason text,p_relationship_confirmed boolean,p_duplicate_check_completed boolean,p_consent_confirmed boolean)
returns text language plpgsql security definer set search_path = '' as $$
begin
if auth.uid() is distinct from '5643ae5d-9619-4973-96ae-699a75db3f5c'::uuid or not public.is_pba_identity_reviewer() or (auth.jwt()->>'aal') is distinct from 'aal2' then raise exception 'Administrator authentication required.'; end if;
if p_review_type is distinct from 'team' or p_review_id is null or p_review_id not in ('7e3cf702-86f3-4f2a-9e48-c8a277211288'::uuid,'9425bf08-29a7-4320-bff4-e39c47e027d9'::uuid) then raise exception 'Only designated fictional applications are available.'; end if;
return public.approve_pba_registration_directly(p_review_id,p_review_type,p_reason,p_relationship_confirmed,p_duplicate_check_completed,p_consent_confirmed); end; $$;
revoke all on function public.approve_pba_test_registration(uuid,text,text,boolean,boolean,boolean) from public,anon,authenticated;
grant execute on function public.approve_pba_test_registration(uuid,text,text,boolean,boolean,boolean) to authenticated;

commit;
