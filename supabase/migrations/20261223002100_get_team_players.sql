begin;

create function public.get_team_players(
  p_team_id uuid
)
returns table (
  player_id uuid,
  membership_id uuid,
  registration_number text,
  first_name text,
  last_name text,
  date_of_birth date,
  shirt_number integer,
  "position" text,
  season text,
  status text,
  joined_at timestamptz,
  left_at timestamptz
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
      'You do not have permission to view this squad.';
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
    pi.id,
    pm.id,
    pi.registration_number,
    pi.first_name,
    pi.last_name,
    pi.date_of_birth,
    pm.shirt_number,
    pm."position",
    pm.season,
    pm.status,
    pm.joined_at,
    pm.left_at
  from public.player_memberships pm
  join public.player_identities pi
    on pi.id = pm.player_id
  where pm.team_id = p_team_id
    and pm.season = v_season
    and pm.status in ('active', 'archived')
  order by
    case when pm.status = 'active' then 0 else 1 end,
    lower(pi.last_name),
    lower(pi.first_name),
    pi.id;
end;
$$;

revoke all on function
  public.get_team_players(uuid)
from public, anon, authenticated;

grant execute on function
  public.get_team_players(uuid)
to authenticated;

commit;
