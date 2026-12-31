BEGIN;

CREATE OR REPLACE FUNCTION public.pba_admin_get_player(p_player_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
    v_result jsonb;
BEGIN
    IF auth.uid() IS NULL
       OR NOT COALESCE(
           public.is_pba_administrator_account(),
           false
       )
       OR COALESCE(auth.jwt() ->> 'aal', '') <> 'aal2'
    THEN
        RAISE EXCEPTION 'Administrator MFA access required'
        USING ERRCODE = '42501';
    END IF;

    SELECT jsonb_build_object(

        'player', jsonb_build_object(
            'id', p.id,
            'first_name', p.first_name,
            'last_name', p.last_name,
            'date_of_birth', p.date_of_birth,
            'registration_number', p.registration_number,
            'registration_status', p.registration_status,
            'registration_verified_at',
                p.registration_verified_at,
            'status', p.status,
            'created_at', p.created_at,
            'is_test_player', p.is_test_player
        ),

        'memberships', (
            SELECT COALESCE(
                jsonb_agg(
                    jsonb_build_object(
                        'id', m.id,
                        'team_id', m.team_id,
                        'team_name', t.name,
                        'season', m.season,
                        'status', m.status,
                        'shirt_number', m.shirt_number,
                        'position', m.position,
                        'joined_at', m.joined_at,
                        'left_at', m.left_at
                    )
                    ORDER BY m.created_at DESC
                ),
                '[]'::jsonb
            )
            FROM public.player_memberships m
            JOIN public.teams t
                ON t.id = m.team_id
            WHERE m.player_id = p.id
        ),

        'linked_accounts', (
            SELECT COALESCE(
                jsonb_agg(
                    jsonb_build_object(
                        'id', l.id,
                        'user_id', l.user_id,
                        'first_name', pr.first_name,
                        'last_name', pr.last_name,
                        'relationship', l.relationship,
                        'status', l.status,
                        'approved_at', l.approved_at,
                        'revoked_at', l.revoked_at
                    )
                    ORDER BY l.created_at DESC
                ),
                '[]'::jsonb
            )
            FROM public.player_account_links l
            LEFT JOIN public.profiles pr
                ON pr.id = l.user_id
            WHERE l.player_id = p.id
        ),

        'identity_reviews', (
            SELECT COALESCE(
                jsonb_agg(
                    jsonb_build_object(
                        'id', r.id,
                        'status', r.status,
                        'identity_verified',
                            r.identity_verified,
                        'relationship_verified',
                            r.relationship_verified,
                        'duplicate_check_completed',
                            r.duplicate_check_completed,
                        'consent_verified',
                            r.consent_verified,
                        'reviewed_at', r.reviewed_at,
                        'created_at', r.created_at,
                        'evidence_count', (
                            SELECT COUNT(*)
                            FROM public.pba_identity_evidence e
                            WHERE
                                e.team_invitation_identity_review_id
                                = r.id
                        )
                    )
                    ORDER BY r.created_at DESC
                ),
                '[]'::jsonb
            )
            FROM public.team_invitation_identity_reviews r
            WHERE r.player_id = p.id
        ),

        'registration_reviews', (
            SELECT COALESCE(
                jsonb_agg(
                    jsonb_build_object(
                        'id', r.id,
                        'status', r.status,
                        'identity_verified',
                            r.identity_verified,
                        'relationship_verified',
                            r.relationship_verified,
                        'duplicate_check_completed',
                            r.duplicate_check_completed,
                        'consent_verified',
                            r.consent_verified,
                        'reviewed_at', r.reviewed_at,
                        'created_at', r.created_at,
                        'evidence_count', (
                            SELECT COUNT(*)
                            FROM public.pba_identity_evidence e
                            WHERE e.player_registration_review_id
                                = r.id
                        )
                    )
                    ORDER BY r.created_at DESC
                ),
                '[]'::jsonb
            )
            FROM public.player_registration_reviews r
            JOIN public.player_account_invitations i
                ON i.id = r.invitation_id
            WHERE i.player_id = p.id
        )

    )
    INTO v_result
    FROM public.player_identities p
    WHERE p.id = p_player_id;

    IF v_result IS NULL THEN
        RAISE EXCEPTION 'Player not found'
        USING ERRCODE = 'P0002';
    END IF;

    RETURN v_result;
END;
$function$;

CREATE OR REPLACE FUNCTION public.pba_admin_list_players(p_search text DEFAULT ''::text, p_limit integer DEFAULT 50, p_offset integer DEFAULT 0)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
    v_result jsonb;
BEGIN
    IF auth.uid() IS NULL
       OR NOT COALESCE(
           public.is_pba_administrator_account(),
           false
       )
       OR COALESCE(auth.jwt() ->> 'aal', '') <> 'aal2'
    THEN
        RAISE EXCEPTION 'Administrator MFA access required'
        USING ERRCODE = '42501';
    END IF;

    SELECT COALESCE(
        jsonb_agg(
            to_jsonb(q)
            ORDER BY q.last_name, q.first_name, q.id
        ),
        '[]'::jsonb
    )
    INTO v_result
    FROM (
        SELECT
            p.id,
            p.first_name,
            p.last_name,
            p.date_of_birth,
            p.registration_number,
            p.registration_status,
            p.registration_verified_at,
            p.status,
            p.created_at,
            p.is_test_player,

            (
                SELECT COUNT(*)
                FROM public.player_memberships m
                WHERE m.player_id = p.id
                AND m.status = 'active'
            ) AS active_memberships,

            (
                SELECT COUNT(*)
                FROM public.player_memberships m
                WHERE m.player_id = p.id
                AND m.status = 'archived'
            ) AS archived_memberships,

            (
                SELECT COUNT(*)
                FROM public.player_account_links l
                WHERE l.player_id = p.id
                AND l.status = 'active'
            ) AS linked_accounts,

            (
                SELECT COUNT(*)
                FROM public.team_invitation_identity_reviews r
                WHERE r.player_id = p.id
                AND r.status = 'pending'
            ) AS pending_identity_reviews

        FROM public.player_identities p

        WHERE
            COALESCE(trim(p_search), '') = ''
            OR strpos(
                lower(concat_ws(
                    ' ',
                    p.first_name,
                    p.last_name,
                    p.registration_number
                )),
                lower(trim(p_search))
            ) > 0

        ORDER BY p.last_name, p.first_name, p.id

        LIMIT LEAST(
            GREATEST(COALESCE(p_limit, 50), 1),
            100
        )

        OFFSET GREATEST(COALESCE(p_offset, 0), 0)
    ) q;

    RETURN v_result;
END;
$function$;

CREATE OR REPLACE FUNCTION public.pba_admin_player_deletion_preview(p_player_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
    v_player public.player_identities%ROWTYPE;
    v_memberships uuid[];
    v_links uuid[];
    v_invitations uuid[];
    v_reviews uuid[];
    v_identity_reviews uuid[];
    v_requests uuid[];
    v_evidence uuid[];
    v_counts jsonb;
    v_blockers text[] := ARRAY[]::text[];
    v_enabled boolean;
BEGIN
    IF auth.uid() IS NULL
       OR NOT COALESCE(
           public.is_pba_administrator_account(),
           false
       )
       OR COALESCE(auth.jwt() ->> 'aal', '') <> 'aal2'
    THEN
        RAISE EXCEPTION 'Administrator MFA access required'
        USING ERRCODE = '42501';
    END IF;

    SELECT *
    INTO v_player
    FROM public.player_identities
    WHERE id = p_player_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Player not found'
        USING ERRCODE = 'P0002';
    END IF;

    SELECT COALESCE(
        test_player_deletion_enabled, false
    )
    INTO v_enabled
    FROM public.pba_admin_settings
    WHERE id = true;

    SELECT ARRAY(
        SELECT id
        FROM public.player_memberships
        WHERE player_id = p_player_id
    ) INTO v_memberships;

    SELECT ARRAY(
        SELECT id
        FROM public.player_account_links
        WHERE player_id = p_player_id
    ) INTO v_links;

    SELECT ARRAY(
        SELECT id
        FROM public.player_account_invitations
        WHERE player_id = p_player_id
    ) INTO v_invitations;

    SELECT ARRAY(
        SELECT id
        FROM public.player_registration_reviews
        WHERE invitation_id = ANY(v_invitations)
    ) INTO v_reviews;

    SELECT ARRAY(
        SELECT id
        FROM public.team_invitation_identity_reviews
        WHERE player_id = p_player_id
    ) INTO v_identity_reviews;

    SELECT ARRAY(
        SELECT id
        FROM public.team_invitation_registration_requests
        WHERE existing_player_id = p_player_id
           OR approved_membership_id = ANY(v_memberships)
           OR id IN (
               SELECT registration_request_id
               FROM public.team_invitation_identity_reviews
               WHERE id = ANY(v_identity_reviews)
           )
    ) INTO v_requests;

    SELECT ARRAY(
        SELECT id
        FROM public.pba_identity_evidence
        WHERE player_registration_review_id = ANY(v_reviews)
           OR team_invitation_identity_review_id
                = ANY(v_identity_reviews)
    ) INTO v_evidence;

    SELECT jsonb_build_object(

        'player_identities', 1,

        'team_memberships',
            cardinality(v_memberships),

        'active_memberships', (
            SELECT COUNT(*)
            FROM public.player_memberships
            WHERE id = ANY(v_memberships)
            AND status = 'active'
        ),

        'linked_accounts',
            cardinality(v_links),

        'account_invitations',
            cardinality(v_invitations),

        'invitation_email_verifications', (
            SELECT COUNT(*)
            FROM public.invitation_email_verifications
            WHERE player_invitation_id = ANY(v_invitations)
        ),

        'registration_reviews',
            cardinality(v_reviews),

        'identity_reviews',
            cardinality(v_identity_reviews),

        'registration_requests',
            cardinality(v_requests),

        'identity_evidence',
            cardinality(v_evidence),

        'evidence_assessments', (
            SELECT COUNT(*)
            FROM public.pba_identity_evidence_assessments
            WHERE evidence_id = ANY(v_evidence)
        ),

        'evidence_audit_records', (
            SELECT COUNT(*)
            FROM public.pba_identity_evidence_audit
            WHERE evidence_id = ANY(v_evidence)
        ),

        'approval_history', (
            SELECT COUNT(*)
            FROM public.pba_registration_approval_history
            WHERE player_registration_review_id = ANY(v_reviews)
               OR team_invitation_identity_review_id
                    = ANY(v_identity_reviews)
        ),

        'storage_files', (
            SELECT COUNT(*)
            FROM storage.objects o
            WHERE o.bucket_id = 'pba-identity-evidence'
            AND EXISTS (
                SELECT 1
                FROM public.pba_identity_evidence e
                WHERE e.id = ANY(v_evidence)
                AND e.storage_path = o.name
            )
        ),

        'link_requests', (
            SELECT COUNT(*)
            FROM public.player_link_requests
            WHERE player_id = p_player_id
        ),

        'membership_requests', (
            SELECT COUNT(*)
            FROM public.player_membership_requests
            WHERE player_id = p_player_id
        ),

        'supporter_links', (
            SELECT COUNT(*)
            FROM public.team_supporter_links
            WHERE player_id = p_player_id
        ),

        'team_association_history', (
            SELECT COUNT(*)
            FROM public.pba_player_team_association_history
            WHERE player_id = p_player_id
        ),

        'player_notifications', (
            SELECT COUNT(*)
            FROM public.notifications
            WHERE reference_id = p_player_id
        ),

        'fixture_availability', (
            SELECT COUNT(*)
            FROM public.fixture_availability
            WHERE membership_id = ANY(v_memberships)
        ),

        'event_availability', (
            SELECT COUNT(*)
            FROM public.event_availability
            WHERE membership_id = ANY(v_memberships)
        ),

        'match_squad_records', (
            SELECT COUNT(*)
            FROM public.match_squad_players
            WHERE membership_id = ANY(v_memberships)
        ),

        'season_awards', (
            SELECT COUNT(*)
            FROM public.season_award_winners
            WHERE membership_id = ANY(v_memberships)
        ),

        'season_voting_candidates', (
            SELECT COUNT(*)
            FROM public.season_voting_candidates
            WHERE membership_id = ANY(v_memberships)
        ),

        'season_votes', (
            SELECT COUNT(*)
            FROM public.season_votes
            WHERE voter_membership_id = ANY(v_memberships)
        ),

        'identity_reconciliations', (
            SELECT COUNT(*)
            FROM public.player_identity_reconciliations
            WHERE permanent_player_id = p_player_id
               OR provisional_player_id = p_player_id
               OR membership_id = ANY(v_memberships)
               OR invitation_id = ANY(v_invitations)
        )

    ) INTO v_counts;

    IF EXISTS (
        SELECT 1
        FROM public.player_memberships
        WHERE id = ANY(v_memberships)
        AND status IS DISTINCT FROM 'archived'
    ) THEN
        v_blockers := array_append(
            v_blockers,
            'Player has non-archived team memberships'
        );
    END IF;

    IF (
        (v_counts ->> 'fixture_availability')::bigint
        + (v_counts ->> 'event_availability')::bigint
        + (v_counts ->> 'match_squad_records')::bigint
        + (v_counts ->> 'season_awards')::bigint
        + (v_counts ->> 'season_voting_candidates')::bigint
        + (v_counts ->> 'season_votes')::bigint
    ) > 0 THEN
        v_blockers := array_append(
            v_blockers,
            'Player has protected football history'
        );
    END IF;

    IF (v_counts ->> 'identity_reconciliations')::bigint > 0
    THEN
        v_blockers := array_append(
            v_blockers,
            'Player has identity reconciliation records'
        );
    END IF;

    IF v_player.photo_path IS NOT NULL THEN
        v_blockers := array_append(
            v_blockers,
            'Player has a profile photo requiring cleanup'
        );
    END IF;

    IF EXISTS (
        SELECT 1
        FROM public.player_account_links
        WHERE authorised_by_link_id = ANY(v_links)
        AND player_id <> p_player_id
    ) OR EXISTS (
        SELECT 1
        FROM public.player_account_invitations
        WHERE (
            authorising_link_id = ANY(v_links)
            OR membership_id = ANY(v_memberships)
        )
        AND player_id IS DISTINCT FROM p_player_id
    ) OR EXISTS (
        SELECT 1
        FROM public.team_invitation_identity_reviews
        WHERE (
            registration_request_id = ANY(v_requests)
            OR account_link_id = ANY(v_links)
        )
        AND player_id <> p_player_id
    ) THEN
        v_blockers := array_append(
            v_blockers,
            'Records are shared with another player identity'
        );
    END IF;

    IF NOT v_player.is_test_player THEN
        v_blockers := array_append(v_blockers, 'Protected player: not designated as test data');
    END IF;

    RETURN jsonb_build_object(
        'is_test_player', v_player.is_test_player,
        'player_id', v_player.id,
        'first_name', v_player.first_name,
        'last_name', v_player.last_name,
        'registration_number', v_player.registration_number,
        'registration_status', v_player.registration_status,
        'development_deletion_enabled',
            COALESCE(v_enabled, false),
        'counts', v_counts,
        'blockers', to_jsonb(v_blockers),
        'preliminary_checks_passed',
            cardinality(v_blockers) = 0,
        'deletion_permitted', false
    );
END;
$function$;

COMMIT;
