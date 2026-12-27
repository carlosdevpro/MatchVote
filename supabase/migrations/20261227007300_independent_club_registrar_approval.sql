begin;

-- ==========================================
-- 073: INDEPENDENT CLUB REGISTRAR APPROVAL
-- ==========================================

create or replace function public.review_club_registrar_application(
    p_acceptance_id uuid,
    p_approve boolean,
    p_review_reference text,
    p_existing_club_id uuid default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_user_id uuid := auth.uid();
    v_reference text := trim(p_review_reference);
    v_team_id uuid;
    v_nomination_id uuid;
    v_nomination public.club_registrar_nominations%rowtype;
    v_acceptance public.club_registrar_acceptances%rowtype;
    v_club_id uuid;
begin

    if v_user_id is null then
        raise exception 'You must be signed in.';
    end if;

    perform 1
    from public.club_authorisation_officers o
    where o.user_id = v_user_id
      and o.status = 'active'
    for share;

    if not found then
        raise exception
            'PBA club authorisation permission required.';
    end if;

    if p_approve is null then
        raise exception 'A review decision is required.';
    end if;

    if v_reference is null
       or char_length(v_reference) not between 1 and 200
    then
        raise exception 'A valid review reference is required.';
    end if;

    select n.team_id, n.id
    into v_team_id, v_nomination_id
    from public.club_registrar_acceptances a
    join public.club_registrar_nominations n
        on n.id = a.nomination_id
    where a.id = p_acceptance_id
      and a.status = 'pending'
      and n.status = 'pending';

    if not found then
        raise exception 'Application unavailable.';
    end if;

    -- Serialise club authorisation decisions.

    perform pg_catalog.pg_advisory_xact_lock(618270073);

    -- Lock team before nomination and acceptance.

    perform 1
    from public.teams t
    where t.id = v_team_id
      and t.status = 'active'
      and t.club_id is null
    for update;

    if not found then
        raise exception 'Application unavailable.';
    end if;

    select n.*
    into v_nomination
    from public.club_registrar_nominations n
    where n.id = v_nomination_id
      and n.status = 'pending'
    for update;

    if not found then
        raise exception 'Application unavailable.';
    end if;

    select a.*
    into v_acceptance
    from public.club_registrar_acceptances a
    where a.id = p_acceptance_id
      and a.nomination_id = v_nomination_id
      and a.status = 'pending'
    for update;

    if not found then
        raise exception 'Application unavailable.';
    end if;

    -- Independent review is mandatory.

    if v_user_id = v_nomination.nominated_by
       or v_user_id = v_acceptance.user_id
       or exists (
           select 1
           from public.team_staff ts
           where ts.team_id = v_team_id
             and ts.user_id = v_user_id
             and ts.status = 'active'
       )
    then
        raise exception
            'An independent PBA authorisation officer is required.';
    end if;

    -- Record rejection without granting authority.

    if not p_approve then

        update public.club_registrar_acceptances
        set status = 'rejected',
            reviewed_by = v_user_id,
            reviewed_at = now(),
            review_reference = v_reference
        where id = p_acceptance_id;

        update public.club_registrar_nominations
        set status = 'rejected',
            reviewed_by = v_user_id,
            reviewed_at = now()
        where id = v_nomination_id;

        return null;

    end if;

    -- Confirm the registrar still controls the verified email.

    perform 1
    from auth.users u
    where u.id = v_acceptance.user_id
      and u.email_confirmed_at is not null
      and lower(trim(u.email)) = v_acceptance.accepted_email
      and lower(trim(u.email)) = v_nomination.registrar_email
    for share;

    if not found then
        raise exception
            'Registrar email verification is no longer valid.';
    end if;

    if v_acceptance.authority_declared is distinct from true then
        raise exception 'Registrar acceptance is required.';
    end if;

    -- Confirm the nominating manager remains authorised.

    perform 1
    from public.team_staff ts
    where ts.team_id = v_team_id
      and ts.user_id = v_nomination.nominated_by
      and ts.role = 'manager'
      and ts.status = 'active'
    for share;

    if not found then
        raise exception 'Nominating manager is no longer authorised.';
    end if;

    if exists (
        select 1
        from public.team_staff ts
        where ts.team_id = v_team_id
          and ts.user_id = v_acceptance.user_id
          and ts.status = 'active'
    ) then
        raise exception
            'An independent club registrar is required.';
    end if;

    -- Use an independently identified existing club,
    -- or create a new club following manual verification.

    if p_existing_club_id is not null then

        select c.id
        into v_club_id
        from public.clubs c
        where c.id = p_existing_club_id
          and c.status = 'active'
        for update;

        if not found then
            raise exception 'Selected club is unavailable.';
        end if;

    else

        -- Prevent obvious duplicate club records.

        if exists (
            select 1
            from public.clubs c
            where lower(trim(c.name)) =
                  lower(trim(v_nomination.proposed_club_name))
        ) then
            raise exception
                'A club with this name already exists. Review the existing club record.';
        end if;

        insert into public.clubs (
            name,
            primary_colour,
            secondary_colour,
            status,
            created_by
        )
        select
            v_nomination.proposed_club_name,
            t.primary_colour,
            t.secondary_colour,
            'active',
            v_user_id
        from public.teams t
        where t.id = v_team_id
        returning id into v_club_id;

    end if;

    -- Prevent duplicate current registrar appointments.

    if exists (
        select 1
        from public.club_registrars cr
        where cr.club_id = v_club_id
          and cr.status in ('pending', 'active')
          and (
              cr.user_id = v_acceptance.user_id
              or cr.registrar_email = v_acceptance.accepted_email
          )
    ) then
        raise exception
            'A current registrar appointment already exists.';
    end if;

    insert into public.club_registrars (
        club_id,
        user_id,
        registrar_email,
        status,
        authorised_by,
        authorised_at
    )
    values (
        v_club_id,
        v_acceptance.user_id,
        v_acceptance.accepted_email,
        'active',
        v_user_id,
        now()
    );

    update public.club_registrar_acceptances
    set status = 'approved',
        reviewed_by = v_user_id,
        reviewed_at = now(),
        review_reference = v_reference
    where id = p_acceptance_id;

    update public.club_registrar_nominations
    set status = 'approved',
        club_id = v_club_id,
        reviewed_by = v_user_id,
        reviewed_at = now()
    where id = v_nomination_id;

    -- Create a separate team affiliation request.
    -- Do not automatically grant the team club membership.

    insert into public.club_team_affiliation_requests (
        club_id,
        team_id,
        requested_by
    )
    values (
        v_club_id,
        v_team_id,
        v_nomination.nominated_by
    );

    return v_club_id;

end;
$$;

-- ==========================================
-- FUNCTION PERMISSIONS
-- ==========================================

revoke all on function
    public.review_club_registrar_application(
        uuid, boolean, text, uuid
    )
from public, anon, authenticated;

grant execute on function
    public.review_club_registrar_application(
        uuid, boolean, text, uuid
    )
to authenticated;

commit;
