begin;

create table public.club_registrar_lookup_events (
    id uuid primary key default gen_random_uuid(),

    user_id uuid not null
        references public.profiles(id)
        on delete cascade,

    created_at timestamptz not null
        default clock_timestamp()
);

create index club_registrar_lookup_events_user_time_idx
on public.club_registrar_lookup_events (
    user_id,
    created_at
);

alter table public.club_registrar_lookup_events
enable row level security;

revoke all on table
public.club_registrar_lookup_events
from public, anon, authenticated;


-- Restrict the original lookup to internal use.

alter function public.find_club_registrar(uuid, text)
rename to find_club_registrar_internal;

revoke all on function
public.find_club_registrar_internal(uuid, text)
from public, anon, authenticated;


-- Disable direct nomination access until the protected
-- nomination entry point has been installed.

revoke all on function
public.nominate_club_registrar(uuid, text, text, text, uuid)
from public, anon, authenticated;


-- Provide a rate-limited public lookup function.

create function public.find_club_registrar(
    p_team_id uuid,
    p_registrar_email text
)
returns table (
    club_id uuid,
    club_name text,
    lookup_status text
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

    -- Serialise lookup attempts from the same account.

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

    -- Record searches whether or not a registrar exists.

    insert into public.club_registrar_lookup_events (
        user_id
    )
    values (
        v_user_id
    );

    return query
    select
        r.club_id,
        r.club_name,
        'matched'::text
    from public.find_club_registrar_internal(
        p_team_id,
        v_email
    ) r;

    if not found then

        return query
        select
            null::uuid,
            null::text,
            'no_match'::text;

    end if;

end;
$function$;


revoke all on function
public.find_club_registrar(uuid, text)
from public, anon, authenticated;

grant execute on function
public.find_club_registrar(uuid, text)
to authenticated;

commit;
