BEGIN;
-- Staff-only pilot. Existing table grants and RLS remain unchanged.
CREATE FUNCTION public.pba_staff_schedule(p_team_id uuid)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO '' AS $$
DECLARE v_season text;
BEGIN
 IF NOT public.is_active_team_staff(p_team_id) THEN RAISE EXCEPTION 'Team access required'; END IF;
 SELECT season INTO STRICT v_season FROM public.teams WHERE id=p_team_id AND status='active';
 RETURN jsonb_build_object('season',v_season,'fixtures',coalesce((SELECT jsonb_agg(to_jsonb(f) ORDER BY kickoff_at) FROM public.fixtures f WHERE team_id=p_team_id AND season=v_season),'[]'::jsonb),'events',coalesce((SELECT jsonb_agg(to_jsonb(e) ORDER BY starts_at) FROM public.team_events e WHERE team_id=p_team_id AND season=v_season),'[]'::jsonb));
END $$;
CREATE FUNCTION public.pba_staff_save_schedule(p_team_id uuid,p_kind text,p_id uuid,p_title text,p_type text,p_start timestamptz,p_end timestamptz,p_location text,p_venue text,p_notes text,p_status text,p_availability_required boolean,p_expected_version integer)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
DECLARE v_season text; v_id uuid; v_version integer; v_status text;
BEGIN
 IF NOT public.is_active_team_staff(p_team_id) THEN RAISE EXCEPTION 'Team access required'; END IF;
 SELECT season INTO STRICT v_season FROM public.teams WHERE id=p_team_id AND status='active' FOR UPDATE;
 IF NOT public.is_active_team_staff(p_team_id) THEN RAISE EXCEPTION 'Team access required'; END IF;
 IF p_kind IS NULL OR p_kind NOT IN ('fixture','event') OR p_status IS NULL OR p_status NOT IN ('scheduled','postponed','cancelled') OR nullif(trim(p_title),'') IS NULL OR nullif(trim(p_type),'') IS NULL OR p_start IS NULL THEN RAISE EXCEPTION 'Invalid schedule details'; END IF;
 IF p_kind='fixture' THEN
 IF p_id IS NULL THEN
 INSERT INTO public.fixtures(team_id,season,opposition,fixture_type,kickoff_at,meeting_at,location,venue,notes,status,created_by) VALUES(p_team_id,v_season,trim(p_title),trim(p_type),p_start,p_end,p_location,p_venue,p_notes,p_status,auth.uid()) RETURNING id INTO v_id;
 ELSE
 SELECT schedule_version,status INTO STRICT v_version,v_status FROM public.fixtures WHERE id=p_id AND team_id=p_team_id AND season=v_season FOR UPDATE;
 IF v_version IS DISTINCT FROM p_expected_version OR v_status='completed' OR EXISTS(SELECT 1 FROM public.live_matches WHERE fixture_id=p_id) THEN RAISE EXCEPTION 'Fixture changed or match already created'; END IF;
 UPDATE public.fixtures SET opposition=trim(p_title),fixture_type=trim(p_type),kickoff_at=p_start,meeting_at=p_end,location=p_location,venue=p_venue,notes=p_notes,status=p_status WHERE id=p_id RETURNING id INTO v_id;
 END IF;
 ELSE
 IF p_id IS NULL THEN
 INSERT INTO public.team_events(team_id,season,title,event_type,starts_at,ends_at,venue,notes,status,availability_required,created_by) VALUES(p_team_id,v_season,trim(p_title),trim(p_type),p_start,p_end,p_venue,p_notes,p_status,p_availability_required,auth.uid()) RETURNING id INTO v_id;
 ELSE
 SELECT schedule_version,status INTO STRICT v_version,v_status FROM public.team_events WHERE id=p_id AND team_id=p_team_id AND season=v_season FOR UPDATE;
 IF v_version IS DISTINCT FROM p_expected_version OR v_status='completed' THEN RAISE EXCEPTION 'Event changed or completed'; END IF;
 UPDATE public.team_events SET title=trim(p_title),event_type=trim(p_type),starts_at=p_start,ends_at=p_end,venue=p_venue,notes=p_notes,status=p_status,availability_required=p_availability_required WHERE id=p_id RETURNING id INTO v_id;
 END IF;
 END IF;
 RETURN v_id;
END $$;
CREATE FUNCTION public.pba_staff_availability(p_team_id uuid,p_kind text,p_id uuid)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO '' AS $$
DECLARE v_season text; v_version integer;
BEGIN
 IF NOT public.is_active_team_staff(p_team_id) THEN RAISE EXCEPTION 'Team access required'; END IF;
 SELECT season INTO STRICT v_season FROM public.teams WHERE id=p_team_id AND status='active';
 IF p_kind='fixture' THEN SELECT schedule_version INTO STRICT v_version FROM public.fixtures WHERE id=p_id AND team_id=p_team_id AND season=v_season;
 ELSIF p_kind='event' THEN SELECT schedule_version INTO STRICT v_version FROM public.team_events WHERE id=p_id AND team_id=p_team_id AND season=v_season;
 ELSE RAISE EXCEPTION 'Invalid schedule kind'; END IF;
 RETURN jsonb_build_object('schedule_version',v_version,'players',coalesce((SELECT jsonb_agg(jsonb_build_object('membership_id',m.id,'first_name',p.first_name,'last_name',p.last_name,'response',CASE WHEN a.schedule_version=v_version THEN a.response ELSE 'no_response' END,'requires_reconfirmation',coalesce(a.schedule_version<>v_version,false)) ORDER BY p.last_name,p.first_name) FROM public.player_memberships m JOIN public.player_identities p ON p.id=m.player_id LEFT JOIN (SELECT membership_id,response,schedule_version FROM public.fixture_availability WHERE p_kind='fixture' AND fixture_id=p_id UNION ALL SELECT membership_id,response,schedule_version FROM public.event_availability WHERE p_kind='event' AND event_id=p_id) a ON a.membership_id=m.id WHERE m.team_id=p_team_id AND m.season=v_season AND m.status='active' AND p.status='active'),'[]'::jsonb));
END $$;
CREATE FUNCTION public.pba_staff_save_availability(p_team_id uuid,p_kind text,p_id uuid,p_membership_id uuid,p_response text,p_expected_version integer)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
DECLARE v_season text; v_version integer;
BEGIN
 IF NOT public.is_active_team_staff(p_team_id) THEN RAISE EXCEPTION 'Team access required'; END IF;
 SELECT season INTO STRICT v_season FROM public.teams WHERE id=p_team_id AND status='active' FOR UPDATE;
 IF NOT public.is_active_team_staff(p_team_id) THEN RAISE EXCEPTION 'Team access required'; END IF;
 IF p_response IS NULL OR p_response NOT IN ('available','unavailable','unsure') THEN RAISE EXCEPTION 'Invalid response'; END IF;
 PERFORM 1 FROM public.player_memberships m JOIN public.player_identities p ON p.id=m.player_id WHERE m.id=p_membership_id AND m.team_id=p_team_id AND m.season=v_season AND m.status='active' AND p.status='active' FOR UPDATE OF m;
 IF NOT FOUND THEN RAISE EXCEPTION 'Active membership required'; END IF;
 IF p_kind='fixture' THEN
 SELECT schedule_version INTO STRICT v_version FROM public.fixtures WHERE id=p_id AND team_id=p_team_id AND season=v_season AND status='scheduled' FOR UPDATE;
 IF v_version IS DISTINCT FROM p_expected_version THEN RAISE EXCEPTION 'Schedule changed; refresh'; END IF;
 INSERT INTO public.fixture_availability(fixture_id,membership_id,team_id,season,response,schedule_version,responded_by) VALUES(p_id,p_membership_id,p_team_id,v_season,p_response,v_version,auth.uid()) ON CONFLICT(fixture_id,membership_id) DO UPDATE SET response=excluded.response,schedule_version=excluded.schedule_version,responded_by=excluded.responded_by,responded_at=now();
 ELSIF p_kind='event' THEN
 SELECT schedule_version INTO STRICT v_version FROM public.team_events WHERE id=p_id AND team_id=p_team_id AND season=v_season AND status='scheduled' AND availability_required FOR UPDATE;
 IF v_version IS DISTINCT FROM p_expected_version THEN RAISE EXCEPTION 'Schedule changed; refresh'; END IF;
 INSERT INTO public.event_availability(event_id,membership_id,team_id,season,response,schedule_version,responded_by) VALUES(p_id,p_membership_id,p_team_id,v_season,p_response,v_version,auth.uid()) ON CONFLICT(event_id,membership_id) DO UPDATE SET response=excluded.response,schedule_version=excluded.schedule_version,responded_by=excluded.responded_by,responded_at=now();
 ELSE RAISE EXCEPTION 'Invalid schedule kind'; END IF;
END $$;
REVOKE ALL ON FUNCTION public.pba_staff_schedule(uuid), public.pba_staff_save_schedule(uuid,text,uuid,text,text,timestamptz,timestamptz,text,text,text,text,boolean,integer), public.pba_staff_availability(uuid,text,uuid), public.pba_staff_save_availability(uuid,text,uuid,uuid,text,integer) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.pba_staff_schedule(uuid), public.pba_staff_save_schedule(uuid,text,uuid,text,text,timestamptz,timestamptz,text,text,text,text,boolean,integer), public.pba_staff_availability(uuid,text,uuid), public.pba_staff_save_availability(uuid,text,uuid,uuid,text,integer) TO authenticated;
COMMIT;
