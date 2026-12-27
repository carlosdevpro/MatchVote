begin;

-- ==========================================
-- 069: AUTOMATIC CLUB REGISTRAR RECOGNITION
-- ==========================================

create or replace function public.find_club_registrar(
    p_team_id uuid,
    p_registrar_email text
)
returns table (
    club_id uuid,
    club_name text
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
    v_user_id uuid := auth.uid();
    v_email text := lower(trim(p_registrar_email));
begin

    if v_user_id is null then
        raise exception 'You must be signed in.';
    end if;

    if not public.is_active_team_manager(p_team_id) then
        raise exception 'Team manager permission required.';
    end if;

    if not exists (
        select 1
        from public.teams t
        where t.id = p_team_id
          and t.status = 'active'
          and t.club_id is null
    ) then
        raise exception
            'This team is unavailable or already affiliated.';
    end if;

    if v_email is null
       or char_length(v_email) not between 3 and 254
       or v_email !~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$'
    then
        raise exception 'Enter a valid registrar email address.';
    end if;

    return query
    select distinct
        c.id,
        c.name
    from public.club_registrars cr
    join public.clubs c
        on c.id = cr.club_id
    join auth.users u
        on u.id = cr.user_id
    where cr.registrar_email = v_email
      and cr.status = 'active'
      and c.status = 'active'
      and u.email_confirmed_at is not null
      and lower(trim(u.email)) = v_email
      and cr.user_id <> v_user_id
    order by c.name, c.id;

end;
$$;

-- ==========================================
-- FUNCTION PERMISSIONS
-- ==========================================

revoke all on function
    public.find_club_registrar(uuid, text)
from public, anon, authenticated;

grant execute on function
    public.find_club_registrar(uuid, text)
to authenticated;

commit;
