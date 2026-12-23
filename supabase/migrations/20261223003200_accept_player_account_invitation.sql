begin;

create or replace function public.accept_player_account_invitation(
    p_token text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_user_id uuid := auth.uid();
    v_email text;
    v_token_hash text;
    v_invitation public.player_account_invitations%rowtype;
    v_player public.player_identities%rowtype;
begin

    -- Require an authenticated account.

    if v_user_id is null then
        raise exception 'You must be signed in.';
    end if;

    -- Require a verified email address.

    select lower(trim(email))
    into v_email
    from auth.users
    where id = v_user_id
      and email_confirmed_at is not null;

    if v_email is null then
        raise exception
            'Verify your email address before continuing.';
    end if;

    -- Validate the invitation token.

    if p_token is null
       or p_token !~ '^[a-f0-9]{64}$'
    then
        raise exception
            'This invitation is invalid or unavailable.';
    end if;

    v_token_hash := pg_catalog.encode(
        extensions.digest(p_token, 'sha256'),
        'hex'
    );

    -- Locate the invitation for this recipient.

    select *
    into v_invitation
    from public.player_account_invitations
    where token_hash = v_token_hash
      and invited_email = v_email
      and status = 'pending'
      and expires_at > now();

    if not found then
        raise exception
            'This invitation is invalid or unavailable.';
    end if;

    -- Lock the player before locking the invitation.

    select *
    into v_player
    from public.player_identities
    where id = v_invitation.player_id
      and status = 'active'
    for update;

    if not found then
        raise exception
            'This invitation is invalid or unavailable.';
    end if;

    -- Recheck invitation validity under lock.

    select *
    into v_invitation
    from public.player_account_invitations
    where token_hash = v_token_hash
      and player_id = v_player.id
      and invited_email = v_email
      and status = 'pending'
      and expires_at > now()
    for update;

    if not found then
        raise exception
            'This invitation is invalid or unavailable.';
    end if;

    -- Recheck the original invitation authority.

    if v_invitation.relationship = 'junior' then

        if v_player.registration_status <> 'verified'
           or v_player.date_of_birth <=
               (current_date - interval '18 years')::date
        then
            raise exception
                'This invitation is no longer available.';
        end if;

        if not exists (
            select 1
            from public.player_account_links pal
            where pal.id =
                  v_invitation.authorising_link_id
              and pal.player_id = v_player.id
              and pal.user_id = v_invitation.invited_by
              and pal.user_id <> v_user_id
              and pal.relationship in ('parent', 'guardian')
              and pal.status = 'active'
              and pal.approved_at is not null
        ) then
            raise exception
                'This invitation is no longer available.';
        end if;

    else

        if v_player.registration_status = 'verified' then
            raise exception
                'This invitation is no longer available.';
        end if;

        if not exists (
            select 1
            from public.team_staff ts
            join public.teams t
              on t.id = ts.team_id
            join public.player_memberships pm
              on pm.team_id = t.id
            where ts.team_id = v_invitation.team_id
              and ts.user_id = v_invitation.invited_by
              and ts.role in (
                  'manager',
                  'assistant_manager'
              )
              and ts.status = 'active'
              and t.status = 'active'
              and pm.player_id = v_player.id
              and pm.season = t.season
              and pm.status = 'active'
        ) then
            raise exception
                'This invitation is no longer available.';
        end if;

        if v_invitation.relationship = 'self'
           and v_player.date_of_birth >
               (current_date - interval '18 years')::date
        then
            raise exception
                'Independent registration is unavailable.';
        end if;

    end if;

    -- Prevent conflicting account relationships.

    if exists (
        select 1
        from public.player_account_links
        where player_id = v_player.id
          and user_id = v_user_id
    ) then
        raise exception
            'An account relationship already exists. Review is required.';
    end if;

    -- Create a pending account relationship.
    -- Acceptance does not grant active authority.

    insert into public.player_account_links (
        player_id,
        user_id,
        relationship,
        status,
        authorised_by_link_id
    )
    values (
        v_player.id,
        v_user_id,
        v_invitation.relationship,
        'pending',
        v_invitation.authorising_link_id
    );

    -- Consume the invitation.

    update public.player_account_invitations
    set status = 'accepted',
        accepted_by = v_user_id,
        accepted_at = now(),
        updated_at = now()
    where id = v_invitation.id;

    return v_invitation.id;

end;
$$;

revoke all on function
    public.accept_player_account_invitation(text)
from public, anon, authenticated;

-- Keep internal until the complete registration
-- and approval workflow is ready.

commit;