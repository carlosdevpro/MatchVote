begin;

-- PBA: Stage 6F.1
-- Secure team creation and manager membership.

-- Check whether the current user is an active
-- member of a team's coaching staff.

create function public.is_active_team_staff(
    p_team_id uuid
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
    select exists (
        select 1
        from public.team_staff
        where team_id = p_team_id
          and user_id = (select auth.uid())
          and status = 'active'
    );
$$;

revoke all
on function public.is_active_team_staff(uuid)
from public, anon, authenticated;

grant execute
on function public.is_active_team_staff(uuid)
to authenticated;


-- Create a permanent independent football team
-- and assign its creator as manager.

create function public.create_independent_team(
    p_name text,
    p_age_group text,
    p_season text,
    p_primary_colour text default '#0065C8',
    p_secondary_colour text default '#202124'
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_user_id uuid;
    v_team_id uuid;
begin

    v_user_id := auth.uid();

    if v_user_id is null then
        raise exception 'You must be signed in.';
    end if;

    if not exists (
        select 1
        from public.profiles
        where id = v_user_id
    ) then
        raise exception 'Account profile not found.';
    end if;

    if p_name is null
       or char_length(trim(p_name)) not between 1 and 150
    then
        raise exception 'Please enter a valid team name.';
    end if;

    if p_age_group is null
       or char_length(trim(p_age_group)) not between 1 and 50
    then
        raise exception 'Please enter a valid age group.';
    end if;

    if p_season is null
       or char_length(trim(p_season)) not between 1 and 30
    then
        raise exception 'Please enter a valid season.';
    end if;

    if p_primary_colour is null
       or p_primary_colour !~ '^#[0-9A-Fa-f]{6}$'
       or p_secondary_colour is null
       or p_secondary_colour !~ '^#[0-9A-Fa-f]{6}$'
    then
        raise exception 'Please select valid team colours.';
    end if;

    insert into public.teams (
        club_id,
        name,
        sport,
        age_group,
        season,
        primary_colour,
        secondary_colour,
        status,
        created_by
    )
    values (
        null,
        trim(p_name),
        'football',
        trim(p_age_group),
        trim(p_season),
        upper(p_primary_colour),
        upper(p_secondary_colour),
        'active',
        v_user_id
    )
    returning id into v_team_id;

    insert into public.team_staff (
        team_id,
        user_id,
        role,
        status
    )
    values (
        v_team_id,
        v_user_id,
        'manager',
        'active'
    );

    return v_team_id;

end;
$$;

revoke all
on function public.create_independent_team(
    text, text, text, text, text
)
from public, anon, authenticated;

grant execute
on function public.create_independent_team(
    text, text, text, text, text
)
to authenticated;


-- Allow authorised staff to read their teams.

grant select
on public.teams
to authenticated;

create policy "Active staff can read their teams"
on public.teams
for select
to authenticated
using (
    public.is_active_team_staff(id)
);


-- Allow users to read their own staff memberships.

grant select
on public.team_staff
to authenticated;

create policy "Users can read own staff memberships"
on public.team_staff
for select
to authenticated
using (
    user_id = (select auth.uid())
);

commit;