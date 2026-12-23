begin;

create function public.validate_invitation_verification_code(
    p_recipient_user_id uuid,
    p_verification_id uuid,
    p_code text,
    p_hash_secret text
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_email text;
    v_now timestamptz;
    v_hash text;
    v_record public.invitation_email_verifications%rowtype;
    v_limits public.invitation_verification_limits%rowtype;
begin
    if p_recipient_user_id is null
        or p_verification_id is null
        or p_code is null
        or p_code !~ '^[0-9]{6}$'
        or p_hash_secret is null
        or char_length(p_hash_secret) < 64
    then
        return false;
    end if;

    select lower(trim(u.email))
    into v_email
    from auth.users u
    join public.development_invitation_accounts a
        on a.user_id = u.id
        and a.can_receive
    where u.id = p_recipient_user_id
    and u.email_confirmed_at is not null;

    if not found or v_email is null then
        return false;
    end if;

    select *
    into v_limits
    from public.invitation_verification_limits
    where recipient_user_id = p_recipient_user_id
    for update;

    if not found then
        return false;
    end if;

    v_now := clock_timestamp();

    if v_limits.window_started_at
        <= v_now - interval '1 hour'
    then
        update public.invitation_verification_limits
        set window_started_at = v_now,
            codes_requested = 0,
            failed_attempts = 0,
            updated_at = v_now
        where recipient_user_id = p_recipient_user_id
        returning * into v_limits;
    end if;

    if v_limits.failed_attempts >= 5 then
        return false;
    end if;

    select *
    into v_record
    from public.invitation_email_verifications
    where id = p_verification_id
    and recipient_user_id = p_recipient_user_id
    and recipient_email = v_email
    and invalidated_at is null
    and verified_at is null
    and failed_attempts < 5
    for update;

    if not found then
        return false;
    end if;

    v_now := clock_timestamp();

    if v_record.expires_at <= v_now then
        return false;
    end if;

    if v_record.team_invitation_id is not null then

        perform 1
        from public.team_player_invitations i
        join public.teams t
            on t.id = i.team_id
            and t.season = i.season
            and t.status = 'active'
        join public.team_staff s
            on s.team_id = i.team_id
            and s.user_id = i.invited_by
            and s.role = 'manager'
            and s.status = 'active'
        join public.development_invitation_accounts a
            on a.user_id = i.invited_by
            and a.can_send
        where i.id = v_record.team_invitation_id
        and i.recipient_user_id = p_recipient_user_id
        and i.invited_email = v_email
        and i.status = 'pending'
        and i.expires_at > v_now;

    else

        perform 1
        from public.player_account_invitations i
        join public.teams t
            on t.id = i.team_id
            and t.season = i.membership_season
            and t.status = 'active'
        join public.player_memberships m
            on m.id = i.membership_id
            and m.player_id = i.player_id
            and m.team_id = i.team_id
            and m.season = i.membership_season
            and m.status = 'active'
        join public.team_staff s
            on s.team_id = i.team_id
            and s.user_id = i.invited_by
            and s.role = 'manager'
            and s.status = 'active'
        join public.development_invitation_accounts a
            on a.user_id = i.invited_by
            and a.can_send
        where i.id = v_record.player_invitation_id
        and i.invited_email = v_email
        and i.status = 'pending'
        and i.expires_at > v_now
        and i.relationship in ('self','parent','guardian');

    end if;

    if not found then
        return false;
    end if;

    v_hash := encode(
        extensions.hmac(
            v_record.id::text || ':' || p_code,
            p_hash_secret,
            'sha256'
        ),
        'hex'
    );

    if v_hash <> v_record.code_hash then

        update public.invitation_email_verifications
        set failed_attempts = failed_attempts + 1,
            invalidated_at = case
                when failed_attempts + 1 >= 5
                then v_now
                else invalidated_at
            end
        where id = v_record.id;

        update public.invitation_verification_limits
        set failed_attempts = failed_attempts + 1,
            updated_at = v_now
        where recipient_user_id = p_recipient_user_id;

        return false;

    end if;

    update public.invitation_email_verifications
    set verified_at = v_now
    where id = v_record.id;

    return true;
end;
$$;

revoke all on function
    public.validate_invitation_verification_code(
        uuid, uuid, text, text
    )
from public, anon, authenticated;

grant execute on function
    public.validate_invitation_verification_code(
        uuid, uuid, text, text
    )
to service_role;

notify pgrst, 'reload schema';

commit;
