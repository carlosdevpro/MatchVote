begin;

create function public.submit_team_invitation_registration(
    p_token text,
    p_existing_player_id uuid default null,
    p_first_name text default null,
    p_last_name text default null,
    p_date_of_birth date default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_user uuid := auth.uid();
    v_email text;
    v_invitation public.team_player_invitations%rowtype;
    v_first_name text := trim(p_first_name);
    v_last_name text := trim(p_last_name);
    v_registration_type text;
    v_request_id uuid;
begin
    if v_user is null
        or p_token is null
        or p_token !~ '^[0-9a-f]{64}$'
    then
        raise exception 'Invitation unavailable.';
    end if;

    select lower(trim(u.email))
    into v_email
    from auth.users u
    join public.development_invitation_accounts a
        on a.user_id = u.id
        and a.can_receive
    where u.id = v_user
    and u.email_confirmed_at is not null;

    if not found then
        raise exception 'Invitation unavailable.';
    end if;

    select *
    into v_invitation
    from public.team_player_invitations
    where token_hash = encode(
        extensions.digest(p_token, 'sha256'),
        'hex'
    )
    and recipient_user_id = v_user
    and invited_email = v_email
    and status = 'pending'
    and expires_at > clock_timestamp();

    if not found then
        raise exception 'Invitation unavailable.';
    end if;

    perform 1
    from public.teams
    where id = v_invitation.team_id
    and season = v_invitation.season
    and status = 'active'
    for update;

    if not found then
        raise exception 'Team unavailable.';
    end if;

    perform 1
    from public.team_staff
    where team_id = v_invitation.team_id
    and user_id = v_invitation.invited_by
    and role = 'manager'
    and status = 'active'
    for share;

    if not found then
        raise exception 'Invitation unavailable.';
    end if;

    perform 1
    from public.development_invitation_accounts
    where user_id = v_invitation.invited_by
    and can_send
    for share;

    if not found then
        raise exception 'Invitation unavailable.';
    end if;

    select *
    into v_invitation
    from public.team_player_invitations
    where id = v_invitation.id
    and recipient_user_id = v_user
    and invited_email = v_email
    and status = 'pending'
    and expires_at > clock_timestamp()
    for update;

    if not found then
        raise exception 'Invitation unavailable.';
    end if;

    perform public.require_invitation_email_verification(
        v_invitation.id,
        null
    );

    if p_existing_player_id is not null then

        v_registration_type := 'existing';

        if p_first_name is not null
            or p_last_name is not null
            or p_date_of_birth is not null
        then
            raise exception 'Select one registration option.';
        end if;

        perform 1
        from public.player_identities
        where id = p_existing_player_id
        and status = 'active'
        and registration_status = 'verified'
        for share;

        if not found then
            raise exception 'Player unavailable.';
        end if;

        if v_invitation.relationship = 'self' then

            if not public.is_authorised_independent_player(
                p_existing_player_id
            ) then
                raise exception 'Player authority required.';
            end if;

        else

            if not public.is_authorised_player_guardian(
                p_existing_player_id
            ) then
                raise exception 'Player authority required.';
            end if;

        end if;

        perform 1
        from public.player_account_links
        where player_id = p_existing_player_id
        and user_id = v_user
        and relationship = v_invitation.relationship
        and status = 'active'
        and approved_at is not null
        for share;

        if not found then
            raise exception 'Player relationship does not match.';
        end if;

        if exists (
            select 1
            from public.player_memberships
            where player_id = p_existing_player_id
            and team_id = v_invitation.team_id
            and season = v_invitation.season
            and status in ('active','pending')
        ) then
            raise exception 'Player already registered with this team.';
        end if;

        if exists (
            select 1
            from public.player_membership_requests
            where player_id = p_existing_player_id
            and team_id = v_invitation.team_id
            and season = v_invitation.season
            and status = 'pending'
        ) then
            raise exception 'A joining request already exists.';
        end if;

    else

        v_registration_type := 'new';

        if v_first_name is null
            or v_last_name is null
            or char_length(v_first_name) not between 1 and 100
            or char_length(v_last_name) not between 1 and 100
            or p_date_of_birth is null
            or p_date_of_birth > current_date
            or p_date_of_birth <
                (current_date - interval '120 years')::date
        then
            raise exception 'Valid player details are required.';
        end if;

        if v_invitation.relationship = 'self'
            and p_date_of_birth >
                (current_date - interval '18 years')::date
        then
            raise exception 'Parent or guardian registration required.';
        end if;

        if exists (
            select 1
            from public.player_memberships m
            join public.player_identities p
                on p.id = m.player_id
            where m.team_id = v_invitation.team_id
            and m.season = v_invitation.season
            and m.status in ('active','pending')
            and lower(trim(p.first_name)) = lower(v_first_name)
            and lower(trim(p.last_name)) = lower(v_last_name)
            and p.date_of_birth = p_date_of_birth
        ) then
            raise exception 'A matching player already exists. Contact your manager.';
        end if;

        if exists (
            select 1
            from public.team_invitation_registration_requests r
            where r.team_id = v_invitation.team_id
            and r.season = v_invitation.season
            and r.status = 'pending'
            and r.registration_type = 'new'
            and lower(trim(r.first_name)) = lower(v_first_name)
            and lower(trim(r.last_name)) = lower(v_last_name)
            and r.date_of_birth = p_date_of_birth
        ) then
            raise exception 'A matching registration is already pending.';
        end if;

    end if;

    insert into public.team_invitation_registration_requests (
        invitation_id,
        team_id,
        season,
        submitted_by,
        relationship,
        registration_type,
        existing_player_id,
        first_name,
        last_name,
        date_of_birth
    )
    values (
        v_invitation.id,
        v_invitation.team_id,
        v_invitation.season,
        v_user,
        v_invitation.relationship,
        v_registration_type,
        p_existing_player_id,
        v_first_name,
        v_last_name,
        p_date_of_birth
    )
    returning id into v_request_id;

    update public.team_player_invitations
    set status = 'accepted'
    where id = v_invitation.id;

    update public.invitation_email_verifications
    set invalidated_at = clock_timestamp()
    where team_invitation_id = v_invitation.id
    and invalidated_at is null;

    return v_request_id;
end;
$$;

revoke all on function
    public.submit_team_invitation_registration(
        text, uuid, text, text, date
    )
from public, anon, authenticated;

grant execute on function
    public.submit_team_invitation_registration(
        text, uuid, text, text, date
    )
to authenticated;

notify pgrst, 'reload schema';

commit;
