begin;

do $migration$
declare
    v_definition text;
    v_original text;
    v_email_lock text;
    v_team_lock_check text;

begin

    select pg_get_functiondef(
        'public.accept_club_registrar_nomination(uuid,boolean)'
        ::regprocedure
    )
    into v_definition;

    v_original := v_definition;


    -- Move the verified email lock after the team lock.

    v_email_lock := $old$
    select lower(trim(u.email))
    into v_email
    from auth.users u
    where u.id = v_user_id
      and u.email_confirmed_at is not null
    for share;
$old$;

    if strpos(v_definition, v_email_lock) = 0 then
        raise exception 'Expected email lock not found.';
    end if;

    v_definition := replace(
        v_definition,
        v_email_lock,
        replace(v_email_lock, 'for share;', ';')
    );


    -- Recheck and lock the verified email after locking
    -- the team and before locking the nomination.

    v_team_lock_check := $old$
    select n.*
    into v_nomination
$old$;

    if strpos(v_definition, v_team_lock_check) = 0 then
        raise exception 'Expected nomination lock not found.';
    end if;

    v_definition := replace(
        v_definition,
        v_team_lock_check,
        $new$
    select lower(trim(u.email))
    into v_email
    from auth.users u
    where u.id = v_user_id
      and u.email_confirmed_at is not null
    for share;

    if v_email is null then
        raise exception 'A verified email address is required.';
    end if;

    select n.*
    into v_nomination
$new$
    );


    -- Only return an existing acceptance if it remains valid.

    if strpos(
        v_definition,
        $old$      and a.status = 'pending';$old$
    ) = 0 then
        raise exception 'Expected acceptance status check not found.';
    end if;

    v_definition := replace(
        v_definition,
        $old$      and a.status = 'pending';$old$,
        $new$      and a.status = 'pending'
      and a.accepted_at < v_nomination.expires_at
      and a.expires_at > clock_timestamp();$new$
    );


    -- Explicitly reject expired nominations before insertion.

    if strpos(
        v_definition,
        '    insert into public.club_registrar_acceptances ('
    ) = 0 then
        raise exception 'Expected acceptance insertion not found.';
    end if;

    v_definition := replace(
        v_definition,
        '    insert into public.club_registrar_acceptances (',
        $new$
    if v_nomination.expires_at <= clock_timestamp() then
        raise exception
            'This registrar nomination is unavailable or has expired.';
    end if;

    insert into public.club_registrar_acceptances (
$new$
    );

    if v_definition = v_original then
        raise exception 'No security changes were applied.';
    end if;

    execute v_definition;

end;
$migration$;

revoke all on function
    public.accept_club_registrar_nomination(uuid, boolean)
from public, anon, authenticated;

grant execute on function
    public.accept_club_registrar_nomination(uuid, boolean)
to authenticated;

commit;
