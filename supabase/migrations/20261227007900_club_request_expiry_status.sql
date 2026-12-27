begin;

do $migration$
declare
    v_definition text;
    v_original text;
begin

    -- Hide expired affiliation requests from registrars.

    v_original := pg_get_functiondef(
        'public.get_my_club_affiliation_requests()'::regprocedure
    );

    v_definition := replace(
        v_original,
        'and r.status = ''pending''',
        'and r.status = ''pending''
         and r.expires_at > now()'
    );

    if v_definition = v_original then
        raise exception 'Affiliation retrieval update failed.';
    end if;

    execute v_definition;


    -- Hide expired nominations unless a valid acceptance
    -- is awaiting independent PBA authorisation.

    v_original := pg_get_functiondef(
        'public.get_my_club_registrar_nominations()'::regprocedure
    );

    v_definition := replace(
        v_original,
        'and n.status = ''pending''',
        'and n.status = ''pending''
         and (
             exists (
                 select 1
                 from public.club_registrar_acceptances a
                 where a.nomination_id = n.id
                   and a.status = ''pending''
                   and a.accepted_at < n.expires_at
                   and a.expires_at > now()
             )
             or (
                 n.expires_at > now()
                 and not exists (
                     select 1
                     from public.club_registrar_acceptances a
                     where a.nomination_id = n.id
                 )
             )
         )'
    );

    if v_definition = v_original then
        raise exception 'Nomination retrieval update failed.';
    end if;

    execute v_definition;


    -- Hide expired applications from PBA officers.

    v_original := pg_get_functiondef(
        'public.get_pending_club_registrar_reviews()'::regprocedure
    );

    v_definition := replace(
        v_original,
        'where a.status = ''pending''',
        'where a.status = ''pending''
         and a.expires_at > now()
         and a.accepted_at < n.expires_at'
    );

    if v_definition = v_original then
        raise exception 'Officer retrieval update failed.';
    end if;

    execute v_definition;


    -- Display expired requests in the manager's history.

    v_original := pg_get_functiondef(
        'public.get_team_club_requests(uuid)'::regprocedure
    );

    v_definition := replace(
        v_original,
        'when n.status = ''pending''
             and exists',
        'when n.status = ''pending''
             and exists (
                 select 1
                 from public.club_registrar_acceptances a
                 where a.nomination_id = n.id
                   and a.status = ''pending''
                   and (
                       a.expires_at <= now()
                       or a.accepted_at >= n.expires_at
                   )
             )
            then ''expired''
            when n.status = ''pending''
             and n.expires_at <= now()
             and not exists (
                 select 1
                 from public.club_registrar_acceptances a
                 where a.nomination_id = n.id
                   and a.status = ''pending''
                   and a.accepted_at < n.expires_at
                   and a.expires_at > now()
             )
            then ''expired''
            when n.status = ''pending''
             and exists'
    );

    if v_definition = v_original then
        raise exception 'Manager nomination status update failed.';
    end if;

    v_original := v_definition;

    v_definition := replace(
        v_original,
        '        r.status,',
        '        case
            when r.status = ''pending''
             and r.expires_at <= now()
            then ''expired''
            else r.status
        end,'
    );

    if v_definition = v_original then
        raise exception 'Manager affiliation status update failed.';
    end if;

    execute v_definition;

end;
$migration$;

commit;
