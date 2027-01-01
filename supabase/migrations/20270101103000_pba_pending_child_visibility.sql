BEGIN;
CREATE OR REPLACE FUNCTION public.get_my_pba_pending_children()
RETURNS TABLE(submission_id uuid, first_name text, last_name text, date_of_birth date, relationship text)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = ''
AS $$
BEGIN
  IF auth.uid() IS NULL OR public.is_pba_administrator_account() THEN
    RAISE EXCEPTION 'Player account access required.' USING ERRCODE = '42501';
  END IF;
  RETURN QUERY
  SELECT s.id, s.first_name, s.last_name, s.date_of_birth, s.relationship
  FROM public.pba_independent_registration_submissions s
  WHERE s.submitted_by = auth.uid()
    AND s.relationship IN ('parent','guardian')
    AND s.status IN ('pending','manual_review','processing')
    AND s.player_id IS NULL
    AND s.consent_confirmed_at IS NOT NULL
  ORDER BY s.created_at DESC, s.id;
END;
$$;
REVOKE ALL ON FUNCTION public.get_my_pba_pending_children() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_my_pba_pending_children() TO authenticated;
COMMIT;
