begin;

create or replace function public.create_player_account_invitation(
    p_player_id uuid,
    p_email text,
    p_relationship text,
    p_team_id uuid default null
)
returns table (
    invitation_id uuid,
    invitation_token text,
    invitation_expires_at timestamptz
)
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_user_id uuid := auth.uid();
    v_email text := lower(trim(p_email));
    v_player public.player_identities%rowtype;
    v_authorising_link_id uuid;
    v_token text;
    v_token_hash text;
    v_invitation_id uuid;
    v_expires_at timestamptz;
begin

    -- Confirm authenticated account.

    if v_user_id is null then
        raise exception 'You must be signed in.';
    end if;

    -- Validate invitation details.

    if v_email is null
       or char_length(v_email) > 254
       or v_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'
    then
        raise exception 'Enter a valid email address.';
    end if;

    if p_relationship is null
       or p_relationship not in (
           'self',
           'parent',
           'guardian',
           'junior'
       )
    then
        raise exception 'Invalid invitation relationship.';
    end if;

    -- Confirm invitation authority.

    if p_relationship = 'junior' then

        if not public.is_authorised_player_guardian(
            p_player_id
        ) then
            raise exception
                'You do not have permission to invite this player.';
        end if;

        select id
        into v_authorising_link_id
        from public.player_account_links
        where player_id = p_player_id
          and user_id = v_user_id
          and relationship in ('parent', 'guardian')
          and status = 'active'
          and approved_at is not null
        for update;

        if not found then
            raise exception
                'Guardian authority is unavailable.';
        end if;

        p_team_id := null;

    else

        if p_team_id is null
           or not public.is_active_team_staff(p_team_id)
        then
            raise exception
                'You do not have permission to create this invitation.';
        end if;

        if not exists (
            select 1
            from public.player_memberships pm
            join public.teams t
              on t.id = pm.team_id
            where pm.player_id = p_player_id
              and pm.team_id = p_team_id
              and pm.season = t.season
              and pm.status = 'active'
              and t.status = 'active'
        ) then
            raise exception
                'This player is unavailable for registration.';
        end if;

    end if;

    -- Lock the player identity.

    select *
    into v_player
    from public.player_identities
    where id = p_player_id
      and status = 'active'
    for update;

    if not found then
        raise exception 'This player is unavailable.';
    end if;

    -- Apply age and registration restrictions.

    if p_relationship = 'self'
       and v_player.date_of_birth >
           (current_date - interval '18 years')::date
    then
        raise exception
            'Independent registration requires an eligible adult player.';
    end if;

    if p_relationship = 'junior' then

        if v_player.registration_status <> 'verified' then
            raise exception
                'Permanent registration must be completed first.';
        end if;

        if v_player.date_of_birth <=
           (current_date - interval '18 years')::date
        then
            raise exception
                'This player requires an independent account.';
        end if;

        if not public.is_authorised_player_guardian(
            p_player_id
        ) then
            raise exception
                'Guardian authority is unavailable.';
        end if;

    else

        if v_player.registration_status = 'verified' then
            raise exception
                'This player already has a verified registration.';
        end if;

    end if;

    -- Prevent invitations to the sender's own email.

    if exists (
        select 1
        from auth.users u
        where u.id = v_user_id
          and lower(u.email) = v_email
    ) then
        raise exception
            'Enter the intended recipient''s email address.';
    end if;

    -- Expire outdated invitations.

    update public.player_account_invitations
    set status = 'expired',
        updated_at = now()
    where player_id = p_player_id
      and status = 'pending'
      and expires_at <= now();

    -- Revoke a previous matching invitation.

    update public.player_account_invitations
    set status = 'revoked',
        revoked_at = now(),
        updated_at = now()
    where player_id = p_player_id
      and invited_email = v_email
      and relationship = p_relationship
      and status = 'pending';

    -- Generate a secure single-use token.

    v_token := pg_catalog.encode(
        extensions.gen_random_bytes(32),
        'hex'
    );

    v_token_hash := pg_catalog.encode(
        extensions.digest(v_token, 'sha256'),
        'hex'
    );

    v_expires_at := now() + interval '7 days';

    -- Store the token hash, not the raw token.

    insert into public.player_account_invitations (
        player_id,
        team_id,
        invited_email,
        relationship,
        invited_by,
        authorising_link_id,
        token_hash,
        status,
        expires_at
    )
    values (
        p_player_id,
        p_team_id,
        v_email,
        p_relationship,
        v_user_id,
        v_authorising_link_id,
        v_token_hash,
        'pending',
        v_expires_at
    )
    returning id into v_invitation_id;

    return query
    select
        v_invitation_id,
        v_token,
        v_expires_at;

end;
$$;

revoke all on function
    public.create_player_account_invitation(
        uuid,
        text,
        text,
        uuid
    )
from public, anon, authenticated;

-- Keep invitation creation internal until
-- secure delivery and acceptance are implemented.

commit;