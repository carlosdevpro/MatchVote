begin;

-- ==========================================
-- ENABLE PROVISIONAL PLAYER REGISTRATION
-- ==========================================

grant execute on function
    public.register_provisional_team_player(
        uuid,
        text,
        text,
        date,
        integer,
        text
    )
to authenticated;

-- ==========================================
-- PROTECT EXISTING PLAYER REGISTRATION
-- ==========================================

-- Only verified permanent registration numbers
-- should be usable for existing player requests.

create or replace function
public.request_existing_team_player(
    p_team_id uuid,
    p_registration_number text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_user_id uuid := auth.uid();
    v_season text;
    v_player_id uuid;
    v_request_id uuid;
    v_code text := upper(trim(p_registration_number));
begin

    if v_user_id is null then
        raise exception 'You must be signed in.';
    end if;

    select season
    into v_season
    from public.teams
    where id = p_team_id
      and status = 'active'
    for update;

    if not found then
        raise exception 'This team is unavailable.';
    end if;

    if not public.is_active_team_staff(p_team_id) then
        raise exception 'Team management permission required.';
    end if;

    if v_code is null
       or v_code !~ '^[A-HJ-NP-Z2-9]{8}$'
    then
        raise exception
            'Enter a valid eight-character registration number.';
    end if;

    select id
    into v_player_id
    from public.player_identities
    where registration_number = v_code
      and registration_status = 'verified'
      and status = 'active';

    if not found then
        raise exception
            'No eligible player was found for this registration number.';
    end if;

    if exists (
        select 1
        from public.player_memberships
        where player_id = v_player_id
          and team_id = p_team_id
          and season = v_season
          and status in ('active', 'pending')
    ) then
        raise exception
            'This player already has a membership with this team.';
    end if;

    if exists (
        select 1
        from public.player_membership_requests
        where player_id = v_player_id
          and team_id = p_team_id
          and season = v_season
          and status = 'pending'
    ) then
        raise exception
            'A membership request is already pending.';
    end if;

    insert into public.player_membership_requests (
        player_id,
        team_id,
        season,
        requested_by,
        request_direction,
        status
    )
    values (
        v_player_id,
        p_team_id,
        v_season,
        v_user_id,
        'team_to_account',
        'pending'
    )
    returning id into v_request_id;

    return v_request_id;

end;
$$;

revoke all on function
    public.request_existing_team_player(uuid, text)
from public, anon, authenticated;

grant execute on function
    public.request_existing_team_player(uuid, text)
to authenticated;

-- ==========================================
-- KEEP INVITATION AND APPROVAL FUNCTIONS
-- RESTRICTED UNTIL SECURITY CHECKS
-- ==========================================

revoke all on function
    public.create_player_account_invitation(
        uuid, text, text, uuid
    )
from public, anon, authenticated;

revoke all on function
    public.accept_player_account_invitation(text)
from public, anon, authenticated;

revoke all on function
    public.complete_player_registration_review(
        uuid,
        boolean,
        boolean,
        boolean,
        boolean,
        boolean,
        text
    )
from public, anon, authenticated;

commit;