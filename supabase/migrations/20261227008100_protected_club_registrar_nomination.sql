begin;

-- Update the original nomination function to use
-- the private registrar lookup.

do $migration$
declare
    v_original text;
    v_definition text;
begin

    v_original := pg_get_functiondef(
        'public.nominate_club_registrar(uuid,text,text,text,uuid)'
        ::regprocedure
    );

    v_definition := replace(
        v_original,
        'from public.find_club_registrar(',
        'from public.find_club_registrar_internal('
    );

    if v_definition = v_original then
        raise exception
            'Internal registrar lookup replacement failed.';
    end if;

    execute v_definition;

end;
$migration$;


-- Preserve the original nomination logic privately.

alter function public.nominate_club_registrar(
    uuid, text, text, text, uuid
)
rename to nominate_club_registrar_internal;

revoke all on function
public.nominate_club_registrar_internal(
    uuid, text, text, text, uuid
)
from public, anon, authenticated;


-- Create the protected nomination entry point.

create function public.nominate_club_registrar(
    p_team_id uuid,
    p_club_name text,
    p_registrar_name text,
    p_registrar_email text,
    p_club_id uuid default null
)
returns table (
    request_id uuid,
    request_type text,
    request_status text
)
language plpgsql
security definer
set search_path = ''
as $function$
declare
    v_user_id uuid := auth.uid();
    v_email text := lower(trim(p_registrar_email));

begin

    if v_user_id is null then
        raise exception 'You must be signed in.';
    end if;

    if not exists (
        select 1
        from public.team_staff ts
        join public.teams t
          on t.id = ts.team_id
        where ts.team_id = p_team_id
          and ts.user_id = v_user_id
          and ts.role = 'manager'
          and ts.status = 'active'
          and t.status = 'active'
          and t.club_id is null
    ) then
        raise exception 'Team manager permission required.';
    end if;

    if v_email is null
       or char_length(v_email) not between 3 and 254
       or v_email !~
          '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$'
    then
        raise exception 'Enter a valid registrar email address.';
    end if;

    -- Share the lookup rate limit introduced in migration 080.

    perform pg_catalog.pg_advisory_xact_lock(
        pg_catalog.hashtextextended(
            'pba-registrar-lookup:' || v_user_id::text,
            0
        )
    );

    if (
        select count(*)
        from public.club_registrar_lookup_events e
        where e.user_id = v_user_id
          and e.created_at >
              clock_timestamp() - interval '1 hour'
    ) >= 10 then

        return query
        select
            null::uuid,
            null::text,
            'rate_limited'::text;

        return;

    end if;

    -- Record the attempt outside the exception block
    -- so rejected nominations still consume the allowance.

    insert into public.club_registrar_lookup_events (
        user_id
    )
    values (
        v_user_id
    );

    begin

        return query
        select
            r.request_id,
            r.request_type,
            'created'::text
        from public.nominate_club_registrar_internal(
            p_team_id,
            p_club_name,
            p_registrar_name,
            v_email,
            p_club_id
        ) r;

    exception
        when raise_exception then

            return query
            select
                null::uuid,
                null::text,
                'request_rejected'::text;

    end;

end;
$function$;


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
