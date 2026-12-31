BEGIN;
CREATE OR REPLACE FUNCTION public.delete_team_player(p_membership_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $function$
BEGIN
    RAISE EXCEPTION 'Permanent player deletion is not permitted. Archive the player instead.' USING ERRCODE = '42501';
END;
$function$;
REVOKE ALL ON FUNCTION public.delete_team_player(uuid) FROM PUBLIC, anon, authenticated;
COMMIT;
