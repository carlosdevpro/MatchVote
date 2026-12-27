begin;

-- List the applicant's own pending identity reviews.

create function public.get_my_pba_identity_applications()
returns table (
    review_id uuid,
    review_type text,
    player_id uuid,
    relationship text,
    submitted_at timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
    if auth.uid() is null then
        raise exception 'Authentication required.';
    end if;

    if public.is_pba_administrator_account() then
        raise exception 'Administrator accounts cannot submit identity evidence.';
    end if;

    return query

    select
        r.id,
        'player'::text,
        i.player_id,
        i.relationship,
        r.created_at
    from public.player_registration_reviews r
    join public.player_account_invitations i
        on i.id = r.invitation_id
    where i.accepted_by = auth.uid()
      and r.status = 'pending'
      and i.relationship in ('self', 'parent', 'guardian')

    union all

    select
        r.id,
        'team'::text,
        r.player_id,
        a.relationship,
        r.created_at
    from public.team_invitation_identity_reviews r
    join public.team_invitation_registration_requests a
        on a.id = r.registration_request_id
    where a.submitted_by = auth.uid()
      and a.withdrawn_at is null
      and r.status = 'pending'
      and a.relationship in ('self', 'parent', 'guardian')

    order by 5 desc;
end;
$$;

-- Create an authorised upload record.

create function public.request_pba_identity_evidence_upload(
    p_review_id uuid,
    p_review_type text,
    p_document_type text,
    p_content_type text,
    p_file_size_bytes bigint
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_user_id uuid := auth.uid();
    v_evidence_id uuid;
    v_relationship text;
    v_count integer;
begin
    if v_user_id is null then
        raise exception 'Authentication required.';
    end if;

    if public.is_pba_administrator_account() then
        raise exception 'Administrator accounts cannot submit identity evidence.';
    end if;

    if p_review_id is null
        or p_review_type is null
        or p_review_type not in ('player', 'team')
    then
        raise exception 'Invalid verification application.';
    end if;

    -- Serialise upload requests for this application.

    perform pg_advisory_xact_lock(
        hashtextextended(
            'pba-evidence:' || p_review_id::text,
            0
        )
    );

    if p_review_type = 'player' then

        select i.relationship
        into v_relationship
        from public.player_registration_reviews r
        join public.player_account_invitations i
            on i.id = r.invitation_id
        where r.id = p_review_id
          and r.status = 'pending'
          and i.accepted_by = v_user_id
        for update of r, i;

    else

        select a.relationship
        into v_relationship
        from public.team_invitation_identity_reviews r
        join public.team_invitation_registration_requests a
            on a.id = r.registration_request_id
        where r.id = p_review_id
          and r.status = 'pending'
          and a.submitted_by = v_user_id
          and a.withdrawn_at is null
        for update of r, a;

    end if;

    if not found
        or v_relationship is null
        or v_relationship not in ('self', 'parent', 'guardian')
    then
        raise exception 'You are not authorised to submit evidence for this application.';
    end if;

    if p_document_type is null
        or p_document_type not in (
            'birth_certificate',
            'parent_guardian_photo_id',
            'adult_player_photo_id',
            'parental_authority_evidence',
            'additional_evidence'
        )
    then
        raise exception 'Unsupported document type.';
    end if;

    if v_relationship = 'self'
        and p_document_type in (
            'parent_guardian_photo_id',
            'parental_authority_evidence'
        )
    then
        raise exception 'Invalid document type for this application.';
    end if;

    if v_relationship in ('parent', 'guardian')
        and p_document_type = 'adult_player_photo_id'
    then
        raise exception 'Invalid document type for this application.';
    end if;

    if p_content_type is null
        or p_content_type not in (
            'application/pdf',
            'image/jpeg',
            'image/png'
        )
    then
        raise exception 'Unsupported file format.';
    end if;

    if p_file_size_bytes is null
        or p_file_size_bytes not between 1 and 10485760
    then
        raise exception 'File size must not exceed 10 MB.';
    end if;

    -- Limit outstanding evidence records per application.

    select count(*)
    into v_count
    from public.pba_identity_evidence e
    where (
        (
            p_review_type = 'player'
            and e.player_registration_review_id = p_review_id
        )
        or
        (
            p_review_type = 'team'
            and e.team_invitation_identity_review_id = p_review_id
        )
    )
    and e.status <> 'deleted';

    if v_count >= 10 then
        raise exception 'Document limit reached for this application.';
    end if;

    -- Limit repeated upload requests.

    select count(*)
    into v_count
    from public.pba_identity_evidence_audit a
    where a.actor_user_id = v_user_id
      and a.event_type = 'upload_requested'
      and a.created_at >= now() - interval '1 hour';

    if v_count >= 20 then
        raise exception 'Upload request limit reached. Please try again later.';
    end if;

    insert into public.pba_identity_evidence (
        player_registration_review_id,
        team_invitation_identity_review_id,
        uploaded_by,
        document_type,
        content_type,
        file_size_bytes
    )
    values (
        case
            when p_review_type = 'player'
            then p_review_id
        end,
        case
            when p_review_type = 'team'
            then p_review_id
        end,
        v_user_id,
        p_document_type,
        p_content_type,
        p_file_size_bytes
    )
    returning id into v_evidence_id;

    insert into public.pba_identity_evidence_audit (
        evidence_id,
        actor_user_id,
        actor_type,
        event_type
    )
    values (
        v_evidence_id,
        v_user_id,
        'applicant',
        'upload_requested'
    );

    return v_evidence_id;
end;
$$;

-- List the applicant's own document records.

create function public.get_my_pba_identity_evidence()
returns table (
    evidence_id uuid,
    review_id uuid,
    review_type text,
    document_type text,
    content_type text,
    file_size_bytes bigint,
    status text,
    created_at timestamptz,
    uploaded_at timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
    if auth.uid() is null then
        raise exception 'Authentication required.';
    end if;

    if public.is_pba_administrator_account() then
        raise exception 'Administrator accounts cannot access applicant evidence.';
    end if;

    return query
    select
        e.id,
        coalesce(
            e.player_registration_review_id,
            e.team_invitation_identity_review_id
        ),
        case
            when e.player_registration_review_id is not null
            then 'player'::text
            else 'team'::text
        end,
        e.document_type,
        e.content_type,
        e.file_size_bytes,
        e.status,
        e.created_at,
        e.uploaded_at
    from public.pba_identity_evidence e
    where e.uploaded_by = auth.uid()
    order by e.created_at desc;
end;
$$;

-- Explicit function permissions.

revoke all on function
    public.get_my_pba_identity_applications(),
    public.request_pba_identity_evidence_upload(
        uuid,text,text,text,bigint
    ),
    public.get_my_pba_identity_evidence()
from public, anon, authenticated;

grant execute on function
    public.get_my_pba_identity_applications(),
    public.request_pba_identity_evidence_upload(
        uuid,text,text,text,bigint
    ),
    public.get_my_pba_identity_evidence()
to authenticated;

commit;
