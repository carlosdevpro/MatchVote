BEGIN;
ALTER TABLE public.pba_test_player_deletion_context ADD COLUMN IF NOT EXISTS cleanup_kind text NOT NULL DEFAULT 'test';
CREATE TABLE IF NOT EXISTS public.pba_admin_player_erasure_log (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), player_id uuid NOT NULL,
 administrator_id uuid NOT NULL, reason text NOT NULL,
 record_counts jsonb NOT NULL, created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.pba_admin_player_erasure_log ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.pba_admin_player_erasure_log FROM PUBLIC, anon, authenticated;
CREATE OR REPLACE FUNCTION public.pba_test_player_cleanup_target() RETURNS uuid
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path='' AS $$
DECLARE v_player_id uuid;
BEGIN
 IF auth.uid() IS NULL OR NOT COALESCE(public.is_pba_administrator_account(),false) OR (auth.jwt()->>'aal') IS DISTINCT FROM 'aal2' THEN RETURN NULL; END IF;
 SELECT c.player_id INTO v_player_id FROM public.pba_test_player_deletion_context c
 JOIN public.player_identities p ON p.id=c.player_id
 WHERE c.transaction_id=pg_catalog.txid_current() AND c.administrator_id=auth.uid()
 AND ((c.cleanup_kind='test' AND p.is_test_player AND EXISTS (SELECT 1 FROM public.pba_admin_settings WHERE id AND test_player_deletion_enabled))
 OR (c.cleanup_kind='admin_erasure' AND p.registration_status='pending' AND EXISTS (SELECT 1 FROM public.pba_admin_player_erasure_log a WHERE a.player_id=p.id AND a.administrator_id=auth.uid())));
 RETURN v_player_id;
END; $$;
REVOKE ALL ON FUNCTION public.pba_test_player_cleanup_target() FROM PUBLIC,anon,authenticated;
CREATE OR REPLACE FUNCTION public.pba_admin_erasure_preview(p_player_id uuid) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE v jsonb; b jsonb; k text;
BEGIN
 v:=public.pba_admin_player_deletion_preview(p_player_id);
 b:=v->'blockers';
 IF v->>'registration_status' IS DISTINCT FROM 'pending' OR v->>'registration_number' IS NOT NULL THEN b:=b||jsonb_build_array('Registered or reviewed identity requires specialist erasure'); END IF;
 FOREACH k IN ARRAY ARRAY['linked_accounts','account_invitations','invitation_email_verifications','registration_reviews','identity_reviews','registration_requests','identity_evidence','evidence_assessments','evidence_audit_records','approval_history','storage_files','link_requests','membership_requests','supporter_links','player_notifications'] LOOP
 IF COALESCE((v->'counts'->>k)::bigint,-1)<>0 THEN b:=b||jsonb_build_array('Additional resolution required: '||k); END IF;
 END LOOP;
 IF (v->'counts'->>'team_memberships')::bigint>1 THEN b:=b||jsonb_build_array('Multiple memberships require specialist erasure'); END IF;
 IF EXISTS (SELECT 1 FROM public.pba_test_player_cleanup_jobs WHERE player_id=p_player_id AND status<>'completed') THEN b:=b||jsonb_build_array('Existing cleanup reservation'); END IF;
 RETURN v||jsonb_build_object('blockers',b,'deletion_permitted',jsonb_array_length(b)=0,'preliminary_checks_passed',jsonb_array_length(b)=0);
END; $$;
REVOKE ALL ON FUNCTION public.pba_admin_erasure_preview(uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.pba_admin_erasure_preview(uuid) TO authenticated;
CREATE OR REPLACE FUNCTION public.pba_admin_erase_unregistered_player(p_player_id uuid,p_confirmation text,p_reason text) RETURNS jsonb
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path='' AS $$
DECLARE p public.player_identities%ROWTYPE; v jsonb; n integer;
BEGIN
 IF auth.uid() IS NULL OR NOT COALESCE(public.is_pba_administrator_account(),false) OR (auth.jwt()->>'aal') IS DISTINCT FROM 'aal2' THEN RAISE EXCEPTION 'Administrator MFA required' USING ERRCODE='42501'; END IF;
 IF p_reason IS NULL OR p_reason NOT IN ('added_by_mistake','duplicate_identity','data_erasure_request','test_data_cleanup','other') THEN RAISE EXCEPTION 'Valid deletion reason required'; END IF;
 PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('pba-cleanup:'||p_player_id::text,0));
 SELECT * INTO p FROM public.player_identities WHERE id=p_player_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Player not found'; END IF;
 IF p_confirmation IS DISTINCT FROM ('DELETE '||p.first_name||' '||p.last_name) THEN RAISE EXCEPTION 'Confirmation mismatch'; END IF;
 LOCK TABLE public.player_memberships,public.player_account_links,public.player_account_invitations,public.player_registration_reviews,public.team_invitation_identity_reviews,public.team_invitation_registration_requests,public.pba_identity_evidence,public.player_link_requests,public.player_membership_requests,public.team_supporter_links,public.fixture_availability,public.event_availability,public.match_squad_players,public.season_award_winners,public.season_voting_candidates,public.season_votes,public.player_identity_reconciliations,public.notifications,public.pba_player_team_association_history IN SHARE ROW EXCLUSIVE MODE;
 v:=public.pba_admin_erasure_preview(p_player_id);
 IF (v->>'deletion_permitted')::boolean IS DISTINCT FROM true THEN RAISE EXCEPTION 'Deletion blocked: %',v->'blockers'; END IF;
 INSERT INTO public.pba_admin_player_erasure_log(player_id,administrator_id,reason,record_counts) VALUES(p_player_id,auth.uid(),p_reason,v->'counts');
 INSERT INTO public.pba_test_player_deletion_context(transaction_id,player_id,administrator_id,cleanup_kind) VALUES(pg_catalog.txid_current(),p_player_id,auth.uid(),'admin_erasure');
 DELETE FROM public.player_memberships WHERE player_id=p_player_id AND status='archived';
 DELETE FROM public.pba_player_team_association_history WHERE player_id=p_player_id;
 DELETE FROM public.pba_test_player_deletion_context WHERE transaction_id=pg_catalog.txid_current() AND player_id=p_player_id;
 DELETE FROM public.player_identities WHERE id=p_player_id AND registration_status='pending' AND registration_number IS NULL;
 GET DIAGNOSTICS n=ROW_COUNT;
 IF n<>1 THEN RAISE EXCEPTION 'Deletion failed'; END IF;
 RETURN jsonb_build_object('success',true,'player_id',p_player_id,'cleanup_status','completed');
END; $$;
REVOKE ALL ON FUNCTION public.pba_admin_erase_unregistered_player(uuid,text,text) FROM PUBLIC,anon,authenticated;
-- Keep mutation private until rollback and permission tests pass.
COMMIT;
