begin;

create function public.request_existing_team_player(
  p_team_id uuid,
  p_registration_number text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid;
  v_player_id uuid;
  v_season text;
  v_registration_number text;
  v_request_id uuid;
begin
  v_user_id := auth.uid();

  if v_user_id is null then
    raise exception 'You must be signed in.';
  end if;

  select t.season
  into v_season
  from public.teams t
  where t.id = p_team_id
    and t.status = 'active'
  for update;

  if not found then
    raise exception 'This team is unavailable.';
  end if;

  if not public.is_active_team_staff(p_team_id) then
    raise exception
      'You do not have permission to add players to this team.';
  end if;

  v_registration_number :=
    upper(trim(p_registration_number));

  if v_registration_number is null
    or v_registration_number !~ '^[A-HJ-NP-Z2-9]{8}$'
  then
    raise exception
      'Please enter a valid eight-character registration number.';
  end if;

  select pi.id
  into v_player_id
  from public.player_identities pi
  where pi.registration_number = v_registration_number
    and pi.status = 'active';

  if not found then
    raise exception
      'Unable to submit a request for this registration number.';
  end if;

  if exists (
    select 1
    from public.player_memberships pm
    where pm.player_id = v_player_id
      and pm.team_id = p_team_id
      and pm.season = v_season
      and pm.status = 'active'
  ) then
    raise exception
      'This player is already registered for your team.';
  end if;

  if exists (
    select 1
    from public.player_membership_requests pmr
    where pmr.player_id = v_player_id
      and pmr.team_id = p_team_id
      and pmr.season = v_season
      and pmr.status = 'pending'
  ) then
    raise exception
      'A membership request is already pending.';
  end if;

  insert into public.player_membership_requests (
    player_id,
    team_id,
    season,
    requested_by,
    direction,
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

commit;