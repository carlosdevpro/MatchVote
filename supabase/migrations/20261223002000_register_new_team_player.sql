begin;

create function public.register_new_team_player(
  p_team_id uuid,
  p_first_name text,
  p_last_name text,
  p_date_of_birth date,
  p_shirt_number integer default null,
  p_position text default null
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
  v_attempt integer;
begin
  v_user_id := auth.uid();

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
    raise exception
      'You do not have permission to register players for this team.';
  end if;

  if p_first_name is null
    or char_length(trim(p_first_name)) not between 1 and 100
  then
    raise exception 'Please enter a valid first name.';
  end if;

  if p_last_name is null
    or char_length(trim(p_last_name)) not between 1 and 100
  then
    raise exception 'Please enter a valid last name.';
  end if;

  if p_date_of_birth is null
    or p_date_of_birth > current_date
    or p_date_of_birth < current_date - interval '120 years'
  then
    raise exception 'Please enter a valid date of birth.';
  end if;

  if p_shirt_number is not null
    and p_shirt_number not between 0 and 999
  then
    raise exception 'Please enter a valid shirt number.';
  end if;

  if char_length(trim(p_position)) > 100 then
    raise exception 'Please enter a valid playing position.';
  end if;

  if exists (
    select 1
    from public.player_identities pi
    join public.player_memberships pm
      on pm.player_id = pi.id
    where pm.team_id = p_team_id
      and pm.season = v_season
      and lower(trim(pi.first_name)) =
          lower(trim(p_first_name))
      and lower(trim(pi.last_name)) =
          lower(trim(p_last_name))
      and pi.date_of_birth = p_date_of_birth
      and pm.status in ('active', 'pending')
  ) then
    raise exception
      'A player with these details is already registered or pending for this team.';
  end if;

  for v_attempt in 1..10 loop

    v_registration_number :=
      public.generate_player_registration_number();

    insert into public.player_identities (
      registration_number,
      first_name,
      last_name,
      date_of_birth,
      status,
      created_by
    )
    values (
      v_registration_number,
      trim(p_first_name),
      trim(p_last_name),
      p_date_of_birth,
      'active',
      v_user_id
    )
    on conflict (registration_number)
    do nothing
    returning id into v_player_id;

    exit when v_player_id is not null;

  end loop;

  if v_player_id is null then
    raise exception
      'Unable to generate a registration number. Please try again.';
  end if;

  insert into public.player_memberships (
    player_id,
    team_id,
    season,
    shirt_number,
    position,
    status,
    origin,
    joined_at,
    created_by
  )
  values (
    v_player_id,
    p_team_id,
    v_season,
    p_shirt_number,
    nullif(trim(p_position), ''),
    'active',
    'direct',
    now(),
    v_user_id
  );

  return v_player_id;
end;
$$;

revoke all on function
  public.register_new_team_player(
    uuid, text, text, date, integer, text
  )
from public, anon, authenticated;

grant execute on function
  public.register_new_team_player(
    uuid, text, text, date, integer, text
  )
to authenticated;

commit;
