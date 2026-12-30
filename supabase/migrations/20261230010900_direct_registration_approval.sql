begin;

-- Reconstructed from applied SQL in development conversation.
create function public.approve_pba_registration_directly(p_review_id uuid,p_review_type text,p_reason text,p_relationship_confirmed boolean,p_duplicate_check_completed boolean,p_consent_confirmed boolean)
returns text language plpgsql security definer set search_path = '' as $$
declare v_user uuid := auth.uid(); v_reason text := btrim(p_reason); v_history_id uuid; v_player_id uuid; v_number text;
begin
if v_user is null or not public.is_pba_identity_reviewer() or (auth.jwt()->>'aal') is distinct from 'aal2' then raise exception 'Administrator authentication required.'; end if;
if p_review_id is null or p_review_type is null or p_review_type not in ('player','team') or v_reason is null or char_length(v_reason) not between 5 and 1000 then raise exception 'Valid application and approval reason required.'; end if;
if p_relationship_confirmed is distinct from true or p_duplicate_check_completed is distinct from true or p_consent_confirmed is distinct from true then raise exception 'Relationship, duplicate and consent checks are required.'; end if;
perform pg_catalog.pg_advisory_xact_lock(618230067::bigint);
if public.has_pba_identity_review_conflict(p_review_id,p_review_type) then raise exception 'Administrator approval is unavailable for this application.'; end if;
if p_review_type='player' then select i.player_id into v_player_id from public.player_registration_reviews r join public.player_account_invitations i on i.id=r.invitation_id where r.id=p_review_id and r.status='pending';
else select r.player_id into v_player_id from public.team_invitation_identity_reviews r where r.id=p_review_id and r.status='pending'; end if;
if v_player_id is null then raise exception 'Pending application unavailable.'; end if;
insert into public.pba_registration_approval_history(player_registration_review_id,team_invitation_identity_review_id,approved_by,approval_method,approval_reason)
values(case when p_review_type='player' then p_review_id else null end,case when p_review_type='team' then p_review_id else null end,v_user,'direct_administrator',v_reason) returning id into v_history_id;
perform public.submit_independent_player_identity_review(p_review_id,p_review_type,true,false,p_relationship_confirmed,p_duplicate_check_completed,p_consent_confirmed,'Direct administrator approval: '||v_history_id::text);
select registration_number into v_number from public.player_identities where id=v_player_id and registration_status='verified';
if v_number is null then raise exception 'Permanent registration ID unavailable.'; end if;
return v_number; end; $$;
revoke all on function public.approve_pba_registration_directly(uuid,text,text,boolean,boolean,boolean) from public,anon,authenticated;

commit;
