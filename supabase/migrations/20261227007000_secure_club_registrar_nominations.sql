begin;

-- ==========================================
-- 070: SECURE CLUB REGISTRAR NOMINATIONS
-- ==========================================

create or replace function public.nominate_club_registrar(
    p_team_id uuid,
    p_club_name text,
    p_registrar_name text,
    p_registrar_email text,
    p_club_id uuid default null
)
returns table (
    request_id uuid,
    request_type text
)
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_user_id uuid := auth.uid();
    v_email text := lower(trim(p_registrar_email));
    v_club_name text := trim(p_club_name);
    v_registrar_name text := trim(p_registrar_name);
    v_matching_clubs uuid[];
    v_club_id uuid;
    v_request_id uuid;
begin

    if v_user_id is null then
        raise exception 'You must be signed in.';
    end if;

    perform 1
    from public.teams t
    where t.id = p_team_id
      and t.status = 'active'
      and t.club_id is null
    for update;

    if not found then
        raise exception
            'Team unavailable or already affiliated.';
    end if;

    perform 1
    from public.team_staff ts
    where ts.team_id = p_team_id
      and ts.user_id = v_user_id
      and ts.role = 'manager'
      and ts.status = 'active'
    for update;

    if not found then
        raise exception 'Team manager permission required.';
    end if;

    if v_email is null
       or char_length(v_email) not between 3 and 254
       or v_email !~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$'
    then
        raise exception 'Enter a valid registrar email address.';
    end if;

    if v_club_name is null
       or char_length(v_club_name) not between 1 and 150
    then
        raise exception 'Enter a valid club name.';
    end if;

    if v_registrar_name is null
       or char_length(v_registrar_name) not between 1 and 150
    then
        raise exception 'Enter the registrar name.';
    end if;

    if exists (
        select 1
        from auth.users u
        where u.id = v_user_id
          and lower(trim(u.email)) = v_email
    ) then
        raise exception
            'You cannot nominate yourself as registrar.';
    end if;

    -- Serialise nominations from the same manager.

    perform pg_catalog.pg_advisory_xact_lock(
        pg_catalog.hashtextextended(
            'pba-registrar-nomination:' || v_user_id::text,
            0
        )
    );

    -- Limit successful nomination and affiliation requests.

    if (
        (
            select count(*)
            from public.club_registrar_nominations n
            where n.nominated_by = v_user_id
              and n.created_at > now() - interval '1 hour'
        )
        +
        (
            select count(*)
            from public.club_team_affiliation_requests a
            where a.requested_by = v_user_id
              and a.created_at > now() - interval '1 hour'
        )
    ) >= 10 then
        raise exception
            'Request limit reached. Please try again later.';
    end if;

    -- Prevent overlapping pending requests.

    if exists (
        select 1
        from public.club_registrar_nominations n
        where n.team_id = p_team_id
          and n.status = 'pending'
    ) or exists (
        select 1
        from public.club_team_affiliation_requests a
        where a.team_id = p_team_id
          and a.status = 'pending'
    ) then
        raise exception
            'This team already has a pending club request.';
    end if;

    -- Recognise existing authorised registrars.

    select coalesce(
        array_agg(r.club_id),
        array[]::uuid[]
    )
    into v_matching_clubs
    from public.find_club_registrar(
        p_team_id,
        v_email
    ) r;

    if cardinality(v_matching_clubs) > 0 then

        if p_club_id is not null then

            if not (p_club_id = any(v_matching_clubs)) then
                raise exception
                    'Selected club is unavailable.';
            end if;

            v_club_id := p_club_id;

        elsif cardinality(v_matching_clubs) = 1 then

            v_club_id := v_matching_clubs[1];

        else

            raise exception
                'This registrar represents multiple clubs. Select a club.';

        end if;

        insert into public.club_team_affiliation_requests (
            club_id,
            team_id,
            requested_by
        )
        values (
            v_club_id,
            p_team_id,
            v_user_id
        )
        returning id into v_request_id;

        return query
        select
            v_request_id,
            'club_affiliation'::text;

        return;

    end if;

    -- New registrar nomination.

    if p_club_id is not null then
        raise exception
            'Selected club is unavailable.';
    end if;

    insert into public.club_registrar_nominations (
        team_id,
        nominated_by,
        proposed_club_name,
        registrar_name,
        registrar_email
    )
    values (
        p_team_id,
        v_user_id,
        v_club_name,
        v_registrar_name,
        v_email
    )
    returning id into v_request_id;

    return query
    select
        v_request_id,
        'registrar_nomination'::text;

end;
$$;

-- ==========================================
-- FUNCTION PERMISSIONS
-- ==========================================

revoke all on function
    public.nominate_club_registrar(
        uuid, text, text, text, uuid
    )
from public, anon, authenticated;

grant execute on function
    public.nominate_club_registrar(
        uuid, text, text, text, uuid
    )
to authenticated;

commit;
