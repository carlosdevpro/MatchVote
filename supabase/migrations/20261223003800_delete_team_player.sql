begin;

create or replace function public.delete_team_player(
    p_membership_id uuid
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_user_id uuid := auth.uid();
    v_team_id uuid;
    v_player_id uuid;
    v_season text;
    v_membership_season text;
begin

    if v_user_id is null then
        raise exception 'You must be signed in.';
    end if;

    select team_id, player_id
    into v_team_id, v_player_id
    from public.player_memberships
    where id = p_membership_id;

    if not found then
        raise exception 'Player membership unavailable.';
    end if;

    select season
    into v_season
    from public.teams
    where id = v_team_id
      and status = 'active'
    for update;

    if not found then
        raise exception 'Team unavailable.';
    end if;

    if not public.is_active_team_manager(v_team_id) then
        raise exception 'Team manager permission required.';
    end if;

    select season
    into v_membership_season
    from public.player_memberships
    where id = p_membership_id
      and team_id = v_team_id
      and status in ('active', 'archived')
    for update;

    if not found
       or v_membership_season <> v_season
    then
        raise exception 'Player membership unavailable.';
    end if;

    -- Protect match history.

    if exists (
        select 1
        from public.match_squad_players
        where membership_id = p_membership_id
    ) then
        raise exception
            'This player has match history. Archive the player instead.';
    end if;

    -- Protect availability records.

    if exists (
        select 1
        from public.fixture_availability
        where membership_id = p_membership_id
    )
    or exists (
        select 1
        from public.event_availability
        where membership_id = p_membership_id
    ) then
        raise exception
            'This player has availability history. Archive the player instead.';
    end if;

    -- Protect existing membership requests.

    if exists (
        select 1
        from public.player_membership_requests
        where player_id = v_player_id
          and team_id = v_team_id
          and season = v_season
          and status = 'pending'
    ) then
        raise exception
            'Resolve outstanding membership requests before deleting.';
    end if;

    -- Protect outstanding registration invitations.

    if exists (
        select 1
        from public.player_account_invitations
        where player_id = v_player_id
          and team_id = v_team_id
          and status in ('pending', 'accepted')
    ) then
        raise exception
            'This player has a registration invitation. Archive the player instead.';
    end if;

    -- Protect associated supporter relationships.

    if exists (
        select 1
        from public.team_supporter_links
        where player_id = v_player_id
          and team_id = v_team_id
          and status in ('pending', 'active')
    ) then
        raise exception
            'This player has associated supporters. Archive the player instead.';
    end if;

    -- Delete only this team's membership.
    -- Never delete the permanent player identity.

    begin

        delete from public.player_memberships
        where id = p_membership_id
          and team_id = v_team_id
          and season = v_season;

    exception
        when foreign_key_violation then
            raise exception
                'This player has associated records. Archive the player instead.';
    end;

end;
$$;

revoke all on function
    public.delete_team_player(uuid)
from public, anon, authenticated;

grant execute on function
    public.delete_team_player(uuid)
to authenticated;

notify pgrst, 'reload schema';

commit;