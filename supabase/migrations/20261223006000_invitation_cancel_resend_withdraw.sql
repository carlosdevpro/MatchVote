begin;

create function public.cancel_development_player_invitation(
    p_invitation_id uuid,
    p_invitation_type text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_user uuid := auth.uid();
    v_team_id uuid;
    v_season text;
    v_now timestamptz := clock_timestamp();
begin
    if v_user is null
        or p_invitation_id is null
        or p_invitation_type is null
        or p_invitation_type not in ('team','player')
    then
        raise exception 'Invitation unavailable.';
    end if;

    if p_invitation_type = 'team' then

        select i.team_id, i.season
        into v_team_id, v_season
        from public.team_player_invitations i
        where i.id = p_invitation_id
        and i.status = 'pending';

    else

        select i.team_id, i.membership_season
        into v_team_id, v_season
        from public.player_account_invitations i
        where i.id = p_invitation_id
        and i.status = 'pending'
        and i.relationship in ('self','parent','guardian');

    end if;

    if not found then
        raise exception 'Invitation unavailable.';
    end if;

    perform 1
    from public.teams
    where id = v_team_id
    and season = v_season
    and status = 'active'
    for update;

    if not found then
        raise exception 'Team unavailable.';
    end if;

    perform 1
    from public.team_staff
    where team_id = v_team_id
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

    if p_invitation_type = 'team' then

        update public.team_player_invitations
        set status = 'revoked'
        where id = p_invitation_id
        and status = 'pending';

    else

        update public.player_account_invitations
        set status = 'revoked',
            revoked_at = v_now,
            updated_at = v_now
        where id = p_invitation_id
        and status = 'pending';

    end if;

    if not found then
        raise exception 'Invitation is no longer pending.';
    end if;

    update public.invitation_email_verifications
    set invalidated_at = v_now
    where invalidated_at is null
    and (
        (
            p_invitation_type = 'team'
            and team_invitation_id = p_invitation_id
        )
        or
        (
            p_invitation_type = 'player'
            and player_invitation_id = p_invitation_id
        )
    );
end;
$$;


create function public.resend_development_player_invitation(
    p_invitation_id uuid,
    p_invitation_type text
)
returns table(
    invitation_id uuid,
    invitation_token text,
    invitation_expires_at timestamptz
)
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_user uuid := auth.uid();
    v_team_id uuid;
    v_membership_id uuid;
    v_season text;
    v_email text;
    v_relationship text;
    v_created_at timestamptz;
    v_status text;
begin
    if v_user is null
        or p_invitation_id is null
        or p_invitation_type is null
        or p_invitation_type not in ('team','player')
    then
        raise exception 'Invitation unavailable.';
    end if;

    if p_invitation_type = 'team' then

        select
            i.team_id,
            i.season,
            i.invited_email,
            i.relationship,
            i.created_at,
            i.status
        into
            v_team_id,
            v_season,
            v_email,
            v_relationship,
            v_created_at,
            v_status
        from public.team_player_invitations i
        where i.id = p_invitation_id;

    else

        select
            i.team_id,
            i.membership_id,
            i.membership_season,
            i.invited_email,
            i.relationship,
            i.created_at,
            i.status
        into
            v_team_id,
            v_membership_id,
            v_season,
            v_email,
            v_relationship,
            v_created_at,
            v_status
        from public.player_account_invitations i
        where i.id = p_invitation_id
        and i.relationship in ('self','parent','guardian');

    end if;

    if not found
        or v_status not in ('pending','expired')
    then
        raise exception 'Invitation cannot be resent.';
    end if;

    perform 1
    from public.development_invitation_accounts
    where user_id = v_user
    and can_send
    for update;

    if not found then
        raise exception 'Development access unavailable.';
    end if;

    perform 1
    from public.teams
    where id = v_team_id
    and season = v_season
    and status = 'active'
    for update;

    if not found then
        raise exception 'Team unavailable.';
    end if;

    perform 1
    from public.team_staff
    where team_id = v_team_id
    and user_id = v_user
    and role = 'manager'
    and status = 'active'
    for share;

    if not found then
        raise exception 'Manager authority required.';
    end if;

    if v_created_at >
        clock_timestamp() - interval '60 seconds'
    then
        raise exception 'Please wait before resending.';
    end if;

    if p_invitation_type = 'team' then

        select i.status
        into v_status
        from public.team_player_invitations i
        where i.id = p_invitation_id
        for update;

    else

        select i.status
        into v_status
        from public.player_account_invitations i
        where i.id = p_invitation_id
        for update;

    end if;

    if not found
        or v_status not in ('pending','expired')
    then
        raise exception 'Invitation cannot be resent.';
    end if;

    if v_status = 'pending' then

        perform public.cancel_development_player_invitation(
            p_invitation_id,
            p_invitation_type
        );

    end if;

    if p_invitation_type = 'team' then

        return query
        select
            i.invitation_id,
            i.invitation_token,
            i.invitation_expires_at
        from public.create_development_team_player_invitation(
            v_team_id,
            v_email,
            v_relationship
        ) i;

    else

        return query
        select
            i.invitation_id,
            i.invitation_token,
            i.invitation_expires_at
        from public.create_development_player_invitation(
            v_membership_id,
            v_email,
            v_relationship
        ) i;

    end if;
end;
$$;


create function public.withdraw_team_invitation_registration(
    p_request_id uuid
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_user uuid := auth.uid();
    v_now timestamptz := clock_timestamp();
begin
    if v_user is null or p_request_id is null then
        raise exception 'Registration request unavailable.';
    end if;

    update public.team_invitation_registration_requests
    set status = 'withdrawn',
        withdrawn_at = v_now,
        updated_at = v_now
    where id = p_request_id
    and submitted_by = v_user
    and status = 'pending';

    if not found then
        raise exception 'Registration request cannot be withdrawn.';
    end if;
end;
$$;


revoke all on function
    public.cancel_development_player_invitation(uuid, text)
from public, anon, authenticated;

revoke all on function
    public.resend_development_player_invitation(uuid, text)
from public, anon, authenticated;

revoke all on function
    public.withdraw_team_invitation_registration(uuid)
from public, anon, authenticated;


grant execute on function
    public.cancel_development_player_invitation(uuid, text)
to authenticated;

grant execute on function
    public.resend_development_player_invitation(uuid, text)
to authenticated;

grant execute on function
    public.withdraw_team_invitation_registration(uuid)
to authenticated;

notify pgrst, 'reload schema';

commit;
