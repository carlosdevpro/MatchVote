begin;

-- Reconstructed from applied SQL in development conversation.
create function public.has_pba_direct_approval_authorisation(p_review_id uuid,p_review_type text)
returns boolean language sql stable security definer set search_path = '' as $$
select auth.uid() is not null and public.is_pba_identity_reviewer()
and coalesce(auth.jwt()->>'aal' = 'aal2', false)
and not public.has_pba_identity_review_conflict(p_review_id,p_review_type)
and exists (select 1 from public.pba_registration_approval_history h
where h.approved_by=auth.uid() and h.approval_method='direct_administrator'
and char_length(btrim(h.approval_reason)) between 5 and 1000
and ((p_review_type='player' and h.player_registration_review_id=p_review_id)
or (p_review_type='team' and h.team_invitation_identity_review_id=p_review_id)));
$$;
revoke all on function public.has_pba_direct_approval_authorisation(uuid,text) from public,anon,authenticated;

commit;
