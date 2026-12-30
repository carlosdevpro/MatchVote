CREATE OR REPLACE FUNCTION public.get_my_pba_player_details(p_player_id uuid)
 RETURNS TABLE(player_id uuid, first_name text, last_name text, date_of_birth date, photo_path text, registration_number text, registration_status text, relationship text, account_link_status text)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
BEGIN
    IF auth.uid() IS NULL
       OR public.is_pba_administrator_account()
    THEN
        RAISE EXCEPTION 'Player account access required.';
    END IF;

    RETURN QUERY
    SELECT
        p.id,
        p.first_name,
        p.last_name,
        CASE WHEN a.account_link_status = 'active' THEN p.date_of_birth ELSE NULL END,
        CASE WHEN a.account_link_status = 'active' THEN p.photo_path ELSE NULL END,
        a.registration_number,
        p.registration_status,
        a.relationship,
        a.account_link_status
    FROM public.get_my_pba_players() a
    JOIN public.player_identities p ON p.id = a.player_id
    WHERE a.player_id = p_player_id;
END;
$function$;

REVOKE ALL ON FUNCTION public.get_my_pba_player_details(uuid) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.get_my_pba_player_details(uuid) TO authenticated;
