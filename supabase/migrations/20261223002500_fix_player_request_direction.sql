-- Migration 025: Correct player membership request direction.
-- Reconstructed from migrations 023 and 024.
-- Already applied to the development database.

begin;

create or replace function public.request_existing_team_player(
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

-- VIEW OUTGOING PLAYER MEMBERSHIP REQUESTS

create or replace function public.get_team_player_requests(
  p_team_id uuid
)
returns table (
  request_id uuid,
  registration_number text,
  season text,
  status text,
  created_at timestamptz,
  reviewed_at timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_season text;
begin
  if auth.uid() is null then
    raise exception 'You must be signed in.';
  end if;

  if not public.is_active_team_staff(p_team_id) then
    raise exception
      'You do not have permission to view these requests.';
  end if;

  select t.season
  into v_season
  from public.teams t
  where t.id = p_team_id
    and t.status = 'active';

  if not found then
    raise exception 'This team is unavailable.';
  end if;

  return query
  select
    pmr.id,
    pi.registration_number,
    pmr.season,
    pmr.status,
    pmr.created_at,
    pmr.reviewed_at
  from public.player_membership_requests pmr
  join public.player_identities pi
    on pi.id = pmr.player_id
  where pmr.team_id = p_team_id
    and pmr.season = v_season
    and pmr.request_direction = 'team_to_account'
  order by
    case when pmr.status = 'pending' then 0 else 1 end,
    pmr.created_at desc;
end;
$$;


-- WITHDRAW OUTGOING PLAYER MEMBERSHIP REQUEST

create or replace function public.withdraw_team_player_request(
  p_request_id uuid
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid;
  v_team_id uuid;
  v_season text;
begin
  v_user_id := auth.uid();

  if v_user_id is null then
    raise exception 'You must be signed in.';
  end if;

  select pmr.team_id
  into v_team_id
  from public.player_membership_requests pmr
  where pmr.id = p_request_id
    and pmr.request_direction = 'team_to_account';

  if not found then
    raise exception 'Membership request is unavailable.';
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
      'You do not have permission to withdraw this request.';
  end if;

  update public.player_membership_requests pmr
  set
    status = 'withdrawn',
    withdrawn_at = now()
  where pmr.id = p_request_id
    and pmr.team_id = v_team_id
    and pmr.season = v_season
    and pmr.request_direction = 'team_to_account'
    and pmr.status = 'pending'
    and (
      pmr.requested_by = v_user_id
      or public.is_active_team_manager(v_team_id)
    );

  if not found then
    raise exception
      'This request is no longer pending or you cannot withdraw it.';
  end if;
end;
$$;


-- FUNCTION PERMISSIONS

revoke all on function
  public.get_team_player_requests(uuid)
from public, anon, authenticated;

grant execute on function
  public.get_team_player_requests(uuid)
to authenticated;

revoke all on function
  public.withdraw_team_player_request(uuid)
from public, anon, authenticated;

grant execute on function
  public.withdraw_team_player_request(uuid)
to authenticated;

commit;
