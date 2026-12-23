begin;

alter table public.team_invitation_registration_requests
add column approved_membership_id uuid
references public.player_memberships(id)
on delete restrict;

alter table public.team_invitation_registration_requests
add constraint valid_approved_membership
check (
    (status = 'approved' and approved_membership_id is not null)
    or
    (status <> 'approved' and approved_membership_id is null)
);

create function public.review_team_invitation_registration(
    p_request_id uuid,
    p_approve boolean
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_user uuid := auth.uid();
    v_request public.team_invitation_registration_requests%rowtype;
    v_invitation public.team_player_invitations%rowtype;
    v_player_id uuid;
    v_membership_id uuid;
    v_now timestamptz;
begin
    if v_user is null
        or p_request_id is null
        or p_approve is null
    then
        raise exception 'Registration request unavailable.';
    end if;

    select *
    into v_request
    from public.team_invitation_registration_requests
    where id = p_request_id
    and status = 'pending';

    if not found then
        raise exception 'Registration request unavailable.';
    end if;

    perform 1
    from public.teams
    where id = v_request.team_id
    and season = v_request.season
    and status = 'active'
    for update;

    if not found then
        raise exception 'Team unavailable.';
    end if;

    perform 1
    from public.team_staff
    where team_id = v_request.team_id
    and user_id = v_user
    and role = 'manager'
    and status = 'active'
    for share;

    if not found then
        raise exception 'Manager authority required.';
    end if;

    perform 1
    from public.development_invitation_accounts
    where user_id = v_user
    and can_send
    for share;

    if not found then
        raise exception 'Development access unavailable.';
    end if;

    select *
    into v_request
    from public.team_invitation_registration_requests
    where id = p_request_id
    and status = 'pending'
    for update;

    if not found then
        raise exception 'Registration request unavailable.';
    end if;

    if v_request.submitted_by = v_user then
        raise exception 'You cannot approve or reject your own registration.';
    end if;

    if not p_approve then

        update public.team_invitation_registration_requests
        set status = 'rejected',
            reviewed_by = v_user,
            reviewed_at = clock_timestamp(),
            updated_at = clock_timestamp()
        where id = p_request_id;

        return null;

    end if;

    select *
    into v_invitation
    from public.team_player_invitations
    where id = v_request.invitation_id
    and team_id = v_request.team_id
    and season = v_request.season
    and recipient_user_id = v_request.submitted_by
    and relationship = v_request.relationship
    and status = 'accepted'
    for share;

    if not found then
        raise exception 'Invitation unavailable.';
    end if;

    perform 1
    from auth.users u
    join public.development_invitation_accounts a
        on a.user_id = u.id
        and a.can_receive
    where u.id = v_request.submitted_by
    and u.email_confirmed_at is not null
    and lower(trim(u.email)) = v_invitation.invited_email
    for share of u, a;

    if not found then
        raise exception 'Recipient verification unavailable.';
    end if;

    if v_request.registration_type = 'existing' then

        v_player_id := v_request.existing_player_id;

        perform 1
        from public.player_identities
        where id = v_player_id
        and status = 'active'
        and registration_status = 'verified'
        and (
            v_request.relationship <> 'self'
            or date_of_birth <=
                (current_date - interval '18 years')::date
        )
        for update;

        if not found then
            raise exception 'Player unavailable.';
        end if;

        perform 1
        from public.player_account_links
        where player_id = v_player_id
        and user_id = v_request.submitted_by
        and relationship = v_request.relationship
        and status = 'active'
        and approved_at is not null
        for share;

        if not found then
            raise exception 'Player authority no longer available.';
        end if;

        if exists (
            select 1
            from public.player_memberships
            where player_id = v_player_id
            and team_id = v_request.team_id
            and season = v_request.season
        ) then
            raise exception 'An existing team membership requires review.';
        end if;

        if exists (
            select 1
            from public.player_membership_requests
            where player_id = v_player_id
            and team_id = v_request.team_id
            and season = v_request.season
            and status = 'pending'
        ) then
            raise exception 'An existing joining request requires review.';
        end if;

        insert into public.player_memberships (
            player_id,
            team_id,
            season,
            status,
            origin,
            joined_at,
            created_by
        )
        values (
            v_player_id,
            v_request.team_id,
            v_request.season,
            'active',
            'request',
            clock_timestamp(),
            v_user
        )
        returning id into v_membership_id;

    else

        if v_request.relationship = 'self'
            and v_request.date_of_birth >
                (current_date - interval '18 years')::date
        then
            raise exception 'Parent or guardian registration required.';
        end if;

        -- Use the existing provisional registration function
        -- to retain duplicate checks and registration safeguards.

        v_player_id := public.register_provisional_team_player(
            v_request.team_id,
            v_request.first_name,
            v_request.last_name,
            v_request.date_of_birth,
            null,
            null
        );

        select m.id
        into v_membership_id
        from public.player_memberships m
        where m.player_id = v_player_id
        and m.team_id = v_request.team_id
        and m.season = v_request.season
        and m.status = 'active';

        if not found then
            raise exception 'Player membership creation failed.';
        end if;

        update public.player_memberships
        set origin = 'request'
        where id = v_membership_id;

        -- Record the recipient's claimed relationship.
        -- Account access remains pending independent verification.

        insert into public.player_account_links (
            player_id,
            user_id,
            relationship,
            status
        )
        values (
            v_player_id,
            v_request.submitted_by,
            v_request.relationship,
            'pending'
        );

    end if;

    v_now := clock_timestamp();

    update public.team_invitation_registration_requests
    set status = 'approved',
        approved_membership_id = v_membership_id,
        reviewed_by = v_user,
        reviewed_at = v_now,
        updated_at = v_now
    where id = p_request_id;

    return v_membership_id;
end;
$$;

revoke all on function
    public.review_team_invitation_registration(uuid, boolean)
from public, anon, authenticated;

grant execute on function
    public.review_team_invitation_registration(uuid, boolean)
to authenticated;

notify pgrst, 'reload schema';

commit;
