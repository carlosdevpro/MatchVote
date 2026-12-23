begin;

create or replace function public.register_provisional_team_player(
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
    v_user_id uuid := auth.uid();
    v_player_id uuid;
    v_season text;
    v_first_name text;
    v_last_name text;
    v_position text;
begin

    -- Confirm authenticated account.

    if v_user_id is null then
        raise exception 'You must be signed in.';
    end if;

    -- Confirm team management permission.

    if not public.is_active_team_staff(p_team_id) then
        raise exception
            'You do not have permission to manage this team.';
    end if;

    -- Lock the active team.

    select season
    into v_season
    from public.teams
    where id = p_team_id
      and status = 'active'
    for update;

    if not found then
        raise exception 'This team is unavailable.';
    end if;

    -- Recheck authority after acquiring the lock.

    if not public.is_active_team_staff(p_team_id) then
        raise exception
            'You do not have permission to manage this team.';
    end if;

    -- Normalise registration details.

    v_first_name := trim(p_first_name);
    v_last_name := trim(p_last_name);
    v_position := nullif(trim(p_position), '');

    -- Validate player details.

    if v_first_name is null
       or char_length(v_first_name) not between 1 and 100
    then
        raise exception 'Enter a valid first name.';
    end if;

    if v_last_name is null
       or char_length(v_last_name) not between 1 and 100
    then
        raise exception 'Enter a valid last name.';
    end if;

    if p_date_of_birth is null
       or p_date_of_birth > current_date
       or p_date_of_birth <
           (current_date - interval '120 years')::date
    then
        raise exception 'Enter a valid date of birth.';
    end if;

    if p_shirt_number is not null
       and p_shirt_number not between 0 and 999
    then
        raise exception
            'Enter a shirt number between 0 and 999.';
    end if;

    if char_length(v_position) > 100 then
        raise exception 'Playing position is too long.';
    end if;

    -- Serialise matching registration attempts
    -- across different teams.

    perform pg_catalog.pg_advisory_xact_lock(
        pg_catalog.hashtextextended(
            lower(v_first_name)
            || '|'
            || lower(v_last_name)
            || '|'
            || p_date_of_birth::text,
            0
        )
    );

    -- Check for a duplicate within this team.

    if exists (
        select 1
        from public.player_identities pi
        join public.player_memberships pm
          on pm.player_id = pi.id
        where lower(trim(pi.first_name)) =
              lower(v_first_name)
          and lower(trim(pi.last_name)) =
              lower(v_last_name)
          and pi.date_of_birth = p_date_of_birth
          and pm.team_id = p_team_id
          and pm.season = v_season
          and pm.status in ('active', 'pending')
    ) then
        raise exception
            'This player is already registered with this team.';
    end if;

    -- Create a provisional identity.
    -- Potential global matches require secure review.
    -- No existing identity details are returned.

    insert into public.player_identities (
        registration_number,
        first_name,
        last_name,
        date_of_birth,
        registration_status,
        status,
        created_by
    )
    values (
        null,
        v_first_name,
        v_last_name,
        p_date_of_birth,
        case
            when exists (
                select 1
                from public.player_identities pi
                where lower(trim(pi.first_name)) =
                      lower(v_first_name)
                  and lower(trim(pi.last_name)) =
                      lower(v_last_name)
                  and pi.date_of_birth = p_date_of_birth
            )
            then 'review_required'
            else 'pending'
        end,
        'active',
        v_user_id
    )
    returning id into v_player_id;

    -- Create the provisional player's squad membership.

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
        v_position,
        'active',
        'direct',
        now(),
        v_user_id
    );

    return v_player_id;

end;
$$;

revoke all on function
    public.register_provisional_team_player(
        uuid,
        text,
        text,
        date,
        integer,
        text
    )
from public, anon, authenticated;

-- Keep the function unavailable to application
-- accounts until invitation and review controls
-- are implemented.

commit;