begin;

-- ==========================================
-- 074: SECURE CLUB TEAM AFFILIATION APPROVAL
-- ==========================================

create or replace function public.review_club_team_affiliation(
    p_request_id uuid,
    p_approve boolean
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_user_id uuid := auth.uid();
    v_team_id uuid;
    v_email text;
    v_request public.club_team_affiliation_requests%rowtype;
begin

    if v_user_id is null then
        raise exception 'You must be signed in.';
    end if;

    if p_approve is null then
        raise exception 'An approval decision is required.';
    end if;

    select r.team_id
    into v_team_id
    from public.club_team_affiliation_requests r
    where r.id = p_request_id
      and r.status = 'pending';

    if not found then
        raise exception 'Affiliation request unavailable.';
    end if;

    -- Lock the team before reviewing the request.

    perform 1
    from public.teams t
    where t.id = v_team_id
      and t.status = 'active'
      and t.club_id is null
    for update;

    if not found then
        raise exception 'Affiliation request unavailable.';
    end if;

    select r.*
    into v_request
    from public.club_team_affiliation_requests r
    where r.id = p_request_id
      and r.team_id = v_team_id
      and r.status = 'pending'
    for update;

    if not found then
        raise exception 'Affiliation request unavailable.';
    end if;

    -- Confirm the registrar has a verified email.

    select lower(trim(u.email))
    into v_email
    from auth.users u
    where u.id = v_user_id
      and u.email_confirmed_at is not null
    for share;

    if v_email is null then
        raise exception 'A verified email address is required.';
    end if;

    -- Confirm the club remains active.

    perform 1
    from public.clubs c
    where c.id = v_request.club_id
      and c.status = 'active'
    for share;

    if not found then
        raise exception 'Affiliation request unavailable.';
    end if;

    -- Confirm active registrar authority for this club.

    perform 1
    from public.club_registrars cr
    where cr.club_id = v_request.club_id
      and cr.user_id = v_user_id
      and cr.registrar_email = v_email
      and cr.status = 'active'
    for share;

    if not found then
        raise exception 'Affiliation request unavailable.';
    end if;

    -- Prevent self-approval and conflicts of interest.

    if v_request.requested_by = v_user_id
       or exists (
           select 1
           from public.team_staff ts
           where ts.team_id = v_team_id
             and ts.user_id = v_user_id
             and ts.status = 'active'
       )
    then
        raise exception
            'An independent club registrar is required.';
    end if;

    -- Record rejection without linking the team.

    if not p_approve then

        update public.club_team_affiliation_requests
        set status = 'rejected',
            reviewed_by = v_user_id,
            reviewed_at = now()
        where id = p_request_id;

        return null;

    end if;

    -- Confirm the requesting manager remains authorised.

    perform 1
    from public.team_staff ts
    where ts.team_id = v_team_id
      and ts.user_id = v_request.requested_by
      and ts.role = 'manager'
      and ts.status = 'active'
    for share;

    if not found then
        raise exception
            'The requesting manager is no longer authorised.';
    end if;

    -- Prevent conflicting pending nominations.

    if exists (
        select 1
        from public.club_registrar_nominations n
        where n.team_id = v_team_id
          and n.status = 'pending'
    ) then
        raise exception
            'A conflicting registrar nomination exists.';
    end if;

    -- Permanently affiliate the team with the club.

    update public.teams
    set club_id = v_request.club_id,
        updated_at = now()
    where id = v_team_id
      and club_id is null
      and status = 'active';

    if not found then
        raise exception 'Team affiliation could not be completed.';
    end if;

    -- Record the registrar's approval.

    update public.club_team_affiliation_requests
    set status = 'approved',
        reviewed_by = v_user_id,
        reviewed_at = now()
    where id = p_request_id;

    return v_request.club_id;

end;
$$;

-- ==========================================
-- FUNCTION PERMISSIONS
-- ==========================================

revoke all on function
    public.review_club_team_affiliation(uuid, boolean)
from public, anon, authenticated;

grant execute on function
    public.review_club_team_affiliation(uuid, boolean)
to authenticated;

commit;
