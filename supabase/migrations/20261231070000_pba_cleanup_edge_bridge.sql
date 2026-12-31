BEGIN;
CREATE OR REPLACE FUNCTION public.pba_service_test_player_cleanup(
 p_administrator_id uuid, p_player_id uuid, p_confirmation text, p_action text
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = '' AS $fn$
DECLARE
 j public.pba_test_player_cleanup_jobs%ROWTYPE;
 p public.player_identities%ROWTYPE;
 preview jsonb;
 manifest jsonb;
 result jsonb;
 old_claims text := current_setting('request.jwt.claims', true);
BEGIN
 -- Only the trusted server role may call this bridge. The Edge Function
 -- verifies the actual user session and MFA through an authenticated RPC.
 IF auth.role() IS DISTINCT FROM 'service_role' THEN
   RAISE EXCEPTION 'Server access required' USING ERRCODE='42501';
 END IF;
 IF p_action NOT IN ('prepare','finalize') OR p_action IS NULL THEN
   RAISE EXCEPTION 'Invalid action';
 END IF;
 PERFORM set_config('request.jwt.claims', jsonb_build_object('sub',p_administrator_id,'role','authenticated','aal','aal2')::text,true);
 IF auth.uid() IS DISTINCT FROM p_administrator_id OR auth.uid() IS NULL OR NOT public.is_pba_administrator_account() THEN
   RAISE EXCEPTION 'Administrator required' USING ERRCODE='42501';
 END IF;
 PERFORM 1 FROM public.pba_admin_settings WHERE id=true AND test_player_deletion_enabled AND evidence_uploads_paused FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Cleanup disabled'; END IF;
 PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('pba-cleanup:'||p_player_id::text,0));
 SELECT * INTO j FROM public.pba_test_player_cleanup_jobs WHERE player_id=p_player_id FOR UPDATE;
 IF FOUND THEN
   IF j.administrator_id IS DISTINCT FROM p_administrator_id THEN RAISE EXCEPTION 'Reservation owner mismatch'; END IF;
   IF j.status='completed' THEN
     PERFORM set_config('request.jwt.claims',coalesce(old_claims,''),true);
     RETURN jsonb_build_object('success',true,'cleanup_status','completed','player_id',p_player_id,'job_id',j.id);
   END IF;
 END IF;
 SELECT * INTO p FROM public.player_identities WHERE id=p_player_id FOR UPDATE;
 IF NOT FOUND OR p.is_test_player IS DISTINCT FROM true THEN RAISE EXCEPTION 'Not an eligible test player'; END IF;
 IF p_confirmation IS DISTINCT FROM ('DELETE '||p.first_name||' '||p.last_name) THEN RAISE EXCEPTION 'Confirmation mismatch'; END IF;
 LOCK TABLE public.player_memberships, public.player_account_links, public.player_account_invitations, public.player_registration_reviews, public.team_invitation_identity_reviews, public.team_invitation_registration_requests, public.pba_identity_evidence IN SHARE ROW EXCLUSIVE MODE;
 preview := public.pba_admin_player_deletion_preview(p_player_id);
 IF (preview->>'preliminary_checks_passed')::boolean IS DISTINCT FROM true THEN RAISE EXCEPTION 'Safety checks failed'; END IF;
 IF j.id IS NULL THEN
   IF p_action <> 'prepare' THEN RAISE EXCEPTION 'Reservation required'; END IF;
   result := public.pba_admin_reserve_test_player_cleanup(p_player_id,p_confirmation);
   SELECT * INTO STRICT j FROM public.pba_test_player_cleanup_jobs WHERE id=(result->>'job_id')::uuid FOR UPDATE;
 END IF;
 SELECT coalesce(jsonb_agg(jsonb_build_object('evidence_id',e.id,'storage_path',e.storage_path,'original_status',e.status) ORDER BY e.id),'[]'::jsonb) INTO manifest
 FROM public.pba_identity_evidence e WHERE public.pba_test_cleanup_owns_review(p_player_id,e.player_registration_review_id,e.team_invitation_identity_review_id);
 IF manifest IS DISTINCT FROM j.evidence_manifest THEN RAISE EXCEPTION 'Evidence manifest changed'; END IF;
 IF p_action='prepare' THEN
   UPDATE public.pba_test_player_cleanup_jobs SET status='storage_cleanup',updated_at=now() WHERE id=j.id;
   result := jsonb_build_object('job_id',j.id,'cleanup_status','storage_cleanup','manifest',manifest);
 ELSE
   UPDATE public.pba_test_player_cleanup_jobs SET status='storage_complete',updated_at=now() WHERE id=j.id;
   result := public.pba_admin_finalize_test_player_cleanup(j.id,p_confirmation);
 END IF;
 PERFORM set_config('request.jwt.claims',coalesce(old_claims,''),true);
 RETURN result;
END;
$fn$;
REVOKE ALL ON FUNCTION public.pba_service_test_player_cleanup(uuid,uuid,text,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.pba_service_test_player_cleanup(uuid,uuid,text,text) TO service_role;
COMMIT;
