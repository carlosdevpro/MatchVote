begin;

-- Reconstructed from applied SQL in development conversation.
do $migration$
declare v_definition text; v_old text := $old$    if p_identity_verified is distinct from true
       or p_relationship_verified is distinct from true
       or p_duplicate_check_completed is distinct from true
       or p_consent_verified is distinct from true
    then$old$;
begin
v_definition := pg_get_functiondef('public.complete_player_registration_review(uuid,boolean,boolean,boolean,boolean,boolean,text)'::regprocedure);
if strpos(v_definition,v_old)=0 then raise exception 'Expected function rule not found'; end if;
execute replace(v_definition,v_old,$new$    if (p_identity_verified is distinct from true and not public.has_pba_direct_approval_authorisation(p_review_id,'player'))
       or p_relationship_verified is distinct from true
       or p_duplicate_check_completed is distinct from true
       or p_consent_verified is distinct from true
    then$new$);
end; $migration$;
revoke all on function public.complete_player_registration_review(uuid,boolean,boolean,boolean,boolean,boolean,text) from public,anon,authenticated;
do $migration$
declare v_definition text; v_old text := $old$        identity_verified = true,
        relationship_verified = true,
        duplicate_check_completed = true,
        consent_verified = true,$old$;
begin
v_definition := pg_get_functiondef('public.complete_player_registration_review(uuid,boolean,boolean,boolean,boolean,boolean,text)'::regprocedure);
if strpos(v_definition,v_old)=0 then raise exception 'Expected function rule not found'; end if;
execute replace(v_definition,v_old,$new$        identity_verified = p_identity_verified,
        relationship_verified = p_relationship_verified,
        duplicate_check_completed = p_duplicate_check_completed,
        consent_verified = p_consent_verified,$new$);
end; $migration$;
revoke all on function public.complete_player_registration_review(uuid,boolean,boolean,boolean,boolean,boolean,text) from public,anon,authenticated;
do $migration$
declare v_definition text; v_old text := $old$        if not (
            p_identity_verified
            and p_relationship_verified
            and p_duplicate_check_completed
            and p_consent_verified
        ) then$old$;
begin
v_definition := pg_get_functiondef('public.complete_team_invitation_identity_review(uuid,boolean,boolean,boolean,boolean,boolean,text)'::regprocedure);
if strpos(v_definition,v_old)=0 then raise exception 'Expected function rule not found'; end if;
execute replace(v_definition,v_old,$new$        if not ((p_identity_verified or public.has_pba_direct_approval_authorisation(p_review_id,'team'))
            and p_relationship_verified and p_duplicate_check_completed and p_consent_verified) then$new$);
end; $migration$;
revoke all on function public.complete_team_invitation_identity_review(uuid,boolean,boolean,boolean,boolean,boolean,text) from public,anon,authenticated;
do $migration$
declare v_definition text; v_old text := $old$    if p_approve and not (
        p_identity_verified
        and p_relationship_verified
        and p_duplicate_check_completed
        and p_consent_verified
    ) then$old$;
begin
v_definition := pg_get_functiondef('public.submit_independent_player_identity_review(uuid,text,boolean,boolean,boolean,boolean,boolean,text)'::regprocedure);
if strpos(v_definition,v_old)=0 then raise exception 'Expected function rule not found'; end if;
execute replace(v_definition,v_old,$new$    if p_approve and not ((p_identity_verified or public.has_pba_direct_approval_authorisation(p_review_id,p_review_type))
        and p_relationship_verified and p_duplicate_check_completed and p_consent_verified) then$new$);
end; $migration$;
revoke all on function public.submit_independent_player_identity_review(uuid,text,boolean,boolean,boolean,boolean,boolean,text) from public,anon,authenticated;

commit;
