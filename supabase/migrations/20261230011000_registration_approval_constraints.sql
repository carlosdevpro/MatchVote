begin;

-- Reconstructed from applied SQL in development conversation.
alter table public.player_registration_reviews drop constraint registration_review_approval_check;
alter table public.player_registration_reviews add constraint registration_review_approval_check check(status <> 'approved' or (relationship_verified is true and duplicate_check_completed is true and consent_verified is true and nullif(btrim(review_reference),'') is not null));
alter table public.team_invitation_identity_reviews drop constraint complete_team_identity_verification;
alter table public.team_invitation_identity_reviews add constraint complete_team_identity_verification check(status <> 'approved' or (relationship_verified is true and duplicate_check_completed is true and consent_verified is true));
create function public.enforce_pba_registration_approval_method() returns trigger language plpgsql security definer set search_path = '' as $$
declare v_review_type text;
begin
if new.status <> 'approved' then return new; end if;
if new.relationship_verified is distinct from true or new.duplicate_check_completed is distinct from true or new.consent_verified is distinct from true then raise exception 'Mandatory registration checks are incomplete.'; end if;
if new.identity_verified is true then return new; end if;
if tg_table_schema <> 'public' then raise exception 'Invalid registration review table.'; end if;
if tg_table_name='player_registration_reviews' then v_review_type := 'player'; elsif tg_table_name='team_invitation_identity_reviews' then v_review_type := 'team'; else raise exception 'Invalid registration review table.'; end if;
if new.identity_verified is distinct from false or new.reviewed_by is distinct from auth.uid() or not public.has_pba_direct_approval_authorisation(new.id,v_review_type) then raise exception 'Protected direct administrator approval is required.'; end if;
if not exists(select 1 from public.pba_registration_approval_history h where h.approved_by=new.reviewed_by and h.approval_method='direct_administrator' and new.review_reference='Direct administrator approval: '||h.id::text and ((v_review_type='player' and h.player_registration_review_id=new.id) or (v_review_type='team' and h.team_invitation_identity_review_id=new.id))) then raise exception 'Matching direct approval history is required.'; end if;
return new; end; $$;
create trigger enforce_pba_player_approval_method before insert or update on public.player_registration_reviews for each row execute function public.enforce_pba_registration_approval_method();
create trigger enforce_pba_team_approval_method before insert or update on public.team_invitation_identity_reviews for each row execute function public.enforce_pba_registration_approval_method();
revoke all on function public.enforce_pba_registration_approval_method() from public,anon,authenticated;

commit;
