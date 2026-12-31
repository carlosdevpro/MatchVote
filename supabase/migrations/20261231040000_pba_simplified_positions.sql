CREATE OR REPLACE FUNCTION public.validate_player_positions(p_position text, p_additional text[])
RETURNS void LANGUAGE plpgsql SET search_path TO '' AS $function$
DECLARE
    allowed_additional CONSTANT text[] := ARRAY['GK','CB','LB','RB','LWB','RWB','CDM','CM','B2B','CAM','LM','RM','LW','RW','CF','ST','UT'];
    allowed_primary CONSTANT text[] := allowed_additional || ARRAY['DEF','MID','ATT'];
BEGIN
    IF (p_position IS NOT NULL AND NOT (p_position = ANY(allowed_primary)))
    OR p_additional IS NULL OR NOT (p_additional <@ allowed_additional)
    OR pg_catalog.array_position(p_additional, NULL::text) IS NOT NULL
    OR COALESCE(p_position = ANY(p_additional), false)
    OR cardinality(p_additional) <> (SELECT count(DISTINCT x) FROM unnest(p_additional) AS u(x))
    THEN RAISE EXCEPTION 'Select valid, distinct playing positions.';
    END IF;
END;
$function$;
