begin;

-- EDIT PLAYER MEMBERSHIP

create or replace function public.update_team_player(
  p_membership_id uuid,
  p_shirt_number integer,
  p_position text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_team_id uuid;
  v_season text;
begin
  if auth.uid() is null then
    raise exception 'You must be signed in.';
  end if;

  select pm.team_id
  into v_team_id
  from public.player_memberships pm
  where pm.id = p_membership_id;

  if not found then
    raise exception 'Player membership is unavailable.';
  end if;

  select t.season
  into v_season
  from public.teams t
  where t.id = v_team_id
    and t.status = 'active'
  for update;

  if not found then
    raise exception 'This team is unavailable.';
  end if;

  if not public.is_active_team_staff(v_team_id) then
    raise exception
      'You do not have permission to edit this player.';
  end if;

  if p_shirt_number is not null
    and p_shirt_number not between 0 and 999
  then
    raise exception 'Please enter a valid shirt number.';
  end if;

  if char_length(trim(p_position)) > 100 then
    raise exception 'Please enter a valid playing position.';
  end if;

  update public.player_memberships
  set
    shirt_number = p_shirt_number,
    "position" = nullif(trim(p_position), '')
  where id = p_membership_id
    and team_id = v_team_id
    and season = v_season
    and status = 'active';

  if not found then
    raise exception 'This player membership is not active.';
  end if;
end;
$$;


-- REMOVE PLAYER FROM SQUAD

create or replace function public.remove_team_player(
  p_membership_id uuid
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_team_id uuid;
  v_season text;
begin
  if auth.uid() is null then
    raise exception 'You must be signed in.';
  end if;

  select pm.team_id
  into v_team_id
  from public.player_memberships pm
  where pm.id = p_membership_id;

  if not found then
    raise exception 'Player membership is unavailable.';
  end if;

  select t.season
  into v_season
  from public.teams t
  where t.id = v_team_id
    and t.status = 'active'
  for update;

  if not found then
    raise exception 'This team is unavailable.';
  end if;

  if not public.is_active_team_manager(v_team_id) then
    raise exception
      'Only a team manager can remove players.';
  end if;

  if exists (
    select 1
    from public.match_squad_players msp
    join public.live_matches lm
      on lm.id = msp.match_id
    where msp.membership_id = p_membership_id
      and msp.removed_at is null
      and lm.status in (
        'preparing',
        'in_progress',
        'interval'
      )
  ) then
    raise exception
      'This player is selected for an unfinished match.';
  end if;

  update public.player_memberships
  set
    status = 'archived',
    left_at = now()
  where id = p_membership_id
    and team_id = v_team_id
    and season = v_season
    and status = 'active';

  if not found then
    raise exception 'This player membership is not active.';
  end if;
end;
$$;


-- FUNCTION PERMISSIONS

revoke all on function
  public.update_team_player(uuid, integer, text)
from public, anon, authenticated;

grant execute on function
  public.update_team_player(uuid, integer, text)
to authenticated;

revoke all on function
  public.remove_team_player(uuid)
from public, anon, authenticated;

grant execute on function
  public.remove_team_player(uuid)
to authenticated;

commit;