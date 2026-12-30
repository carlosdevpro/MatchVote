begin;

create function public.approve_pba_test_registration_with_documents(
    p_review_id uuid,
    p_review_type text,
    p_relationship_confirmed boolean,
    p_duplicate_check_completed boolean,
    p_consent_confirmed boolean
)
returns text
language plpgsql
security definer
set search_path = ''
as $function$
declare
    v_document_type text;
begin

    if auth.uid() is distinct from
        '5643ae5d-9619-4973-96ae-699a75db3f5c'::uuid
       or not public.is_pba_identity_reviewer()
       or (auth.jwt()->>'aal') is distinct from 'aal2'
    then
        raise exception 'Administrator authentication required.';
    end if;

    if p_review_type is distinct from 'team'
       or p_review_id is distinct from
           '9425bf08-29a7-4320-bff4-e39c47e027d9'::uuid
    then
        raise exception
            'Only the designated fictional application is available.';
    end if;

    if p_relationship_confirmed is distinct from true
       or p_duplicate_check_completed is distinct from true
       or p_consent_confirmed is distinct from true
    then
        raise exception
            'Relationship, duplicate and consent checks are required.';
    end if;

    perform pg_catalog.pg_advisory_xact_lock(
        618230067::bigint
    );

    if public.has_pba_identity_review_conflict(
        p_review_id,
        p_review_type
    ) then
        raise exception 'Administrator approval is unavailable.';
    end if;

    lock table
        public.pba_identity_evidence,
        public.pba_identity_evidence_assessments
    in share row exclusive mode nowait;

    foreach v_document_type in array array[
        'birth_certificate',
        'parent_guardian_photo_id'
    ]
    loop

        if not exists (
            select 1
            from public.pba_identity_evidence e
            join lateral (
                select a.decision
                from public.pba_identity_evidence_assessments a
                where a.evidence_id = e.id
                  and a.assessment_mode = 'fictional_test'
                order by a.created_at desc, a.id desc
                limit 1
            ) assessment on true
            where e.team_invitation_identity_review_id =
                p_review_id
              and e.document_type = v_document_type
              and e.status = 'quarantined'
              and assessment.decision = 'accepted'
        ) then
            raise exception
                'Required document has not been accepted: %',
                v_document_type;
        end if;

    end loop;

    return public.approve_pba_test_registration(
        p_review_id,
        p_review_type,
        'Fictional document-based approval: required test documents accepted.',
        p_relationship_confirmed,
        p_duplicate_check_completed,
        p_consent_confirmed
    );

end;
$function$;

revoke all on function
    public.approve_pba_test_registration_with_documents(
        uuid, text, boolean, boolean, boolean
    )
from public, anon, authenticated;

grant execute on function
    public.approve_pba_test_registration_with_documents(
        uuid, text, boolean, boolean, boolean
    )
to authenticated;

commit;
