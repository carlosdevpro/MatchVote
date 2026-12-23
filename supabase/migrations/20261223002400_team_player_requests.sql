begin;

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
    and pmr.direction = 'team_to_account'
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
    and pmr.direction = 'team_to_account';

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
    and pmr.direction = 'team_to_account'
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