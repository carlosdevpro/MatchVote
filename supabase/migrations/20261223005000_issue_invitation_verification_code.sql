begin;

create function public.issue_invitation_verification_code(
    p_recipient_user_id uuid,
    p_team_invitation_id uuid,
    p_player_invitation_id uuid,
    p_hash_secret text
)
returns table(
    verification_id uuid,
    delivery_email text,
    verification_code text,
    code_expires_at timestamptz
)
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_email text;
    v_code text;
    v_id uuid := gen_random_uuid();
    v_now timestamptz := clock_timestamp();
    v_expiry timestamptz;
    v_limits public.invitation_verification_limits%rowtype;
    v_bytes bytea;
    v_random bigint;
begin
    if p_recipient_user_id is null
        or num_nonnulls(
            p_team_invitation_id,
            p_player_invitation_id
        ) <> 1
        or p_hash_secret is null
        or char_length(p_hash_secret) < 64
    then
        raise exception 'Verification unavailable.';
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
        raise exception 'Verification unavailable.';
    end if;

    insert into public.invitation_verification_limits (
        recipient_user_id
    )
    values (p_recipient_user_id)
    on conflict (recipient_user_id) do nothing;

    select *
    into v_limits
    from public.invitation_verification_limits
    where recipient_user_id = p_recipient_user_id
    for update;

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

    if v_limits.codes_requested >= 5
        or v_limits.failed_attempts >= 5
    then
        raise exception 'Verification limit reached. Try again later.';
    end if;

    if v_limits.last_requested_at
        > v_now - interval '60 seconds'
    then
        raise exception 'Please wait before requesting another code.';
    end if;

    if p_team_invitation_id is not null then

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
        where i.id = p_team_invitation_id
        and i.recipient_user_id = p_recipient_user_id
        and i.invited_email = v_email
        and i.status = 'pending'
        and i.expires_at > v_now
        for update of i;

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
        where i.id = p_player_invitation_id
        and i.invited_email = v_email
        and i.status = 'pending'
        and i.expires_at > v_now
        and i.relationship in ('self','parent','guardian')
        for update of i;

    end if;

    if not found then
        raise exception 'Invitation unavailable.';
    end if;

    -- Cryptographically secure random six-digit code.
    -- Rejection sampling avoids modulo bias.

    loop
        v_bytes := extensions.gen_random_bytes(4);

        v_random :=
            get_byte(v_bytes, 0)::bigint * 16777216
            + get_byte(v_bytes, 1)::bigint * 65536
            + get_byte(v_bytes, 2)::bigint * 256
            + get_byte(v_bytes, 3)::bigint;

        exit when v_random < 4294000000;
    end loop;

    v_code := lpad(
        (v_random % 1000000)::text,
        6,
        '0'
    );

    v_now := clock_timestamp();
    v_expiry := v_now + interval '10 minutes';

    update public.invitation_email_verifications
    set invalidated_at = v_now
    where invalidated_at is null
    and (
        (
            p_team_invitation_id is not null
            and team_invitation_id = p_team_invitation_id
        )
        or
        (
            p_player_invitation_id is not null
            and player_invitation_id = p_player_invitation_id
        )
    );

    insert into public.invitation_email_verifications (
        id,
        team_invitation_id,
        player_invitation_id,
        recipient_user_id,
        recipient_email,
        code_hash,
        created_at,
        expires_at
    )
    values (
        v_id,
        p_team_invitation_id,
        p_player_invitation_id,
        p_recipient_user_id,
        v_email,
        encode(
            extensions.hmac(
                v_id::text || ':' || v_code,
                p_hash_secret,
                'sha256'
            ),
            'hex'
        ),
        v_now,
        v_expiry
    );

    update public.invitation_verification_limits
    set codes_requested = codes_requested + 1,
        last_requested_at = v_now,
        updated_at = v_now
    where recipient_user_id = p_recipient_user_id;

    return query
    select v_id, v_email, v_code, v_expiry;
end;
$$;

revoke all on function
    public.issue_invitation_verification_code(
        uuid, uuid, uuid, text
    )
from public, anon, authenticated;

grant execute on function
    public.issue_invitation_verification_code(
        uuid, uuid, uuid, text
    )
to service_role;

notify pgrst, 'reload schema';

commit;
