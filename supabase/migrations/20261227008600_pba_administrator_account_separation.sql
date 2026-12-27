begin;

-- Identify dedicated administrator accounts.

create function public.is_pba_administrator_account()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
    select exists (
        select 1
        from public.player_registration_reviewers r
        where r.user_id = auth.uid()
    );
$$;

revoke all on function
    public.is_pba_administrator_account()
from public, anon, authenticated;

grant execute on function
    public.is_pba_administrator_account()
to authenticated;

-- Restrict ordinary application table access.

create policy "Administrator accounts cannot read team notifications"
on public.notifications
as restrictive
for select
to authenticated
using (not public.is_pba_administrator_account());

create policy "Administrator accounts cannot read staff memberships"
on public.team_staff
as restrictive
for select
to authenticated
using (not public.is_pba_administrator_account());

create policy "Administrator accounts cannot read ordinary team records"
on public.teams
as restrictive
for select
to authenticated
using (not public.is_pba_administrator_account());

create policy "Administrator accounts cannot update ordinary profiles"
on public.profiles
as restrictive
for update
to authenticated
using (not public.is_pba_administrator_account())
with check (not public.is_pba_administrator_account());

-- Dedicated administrators cannot hold ordinary
-- team management permissions.

create or replace function public.is_active_team_manager(
    p_team_id uuid
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
    select
        not public.is_pba_administrator_account()
        and exists (
            select 1
            from public.team_staff
            where team_id = p_team_id
              and user_id = auth.uid()
              and role = 'manager'
              and status = 'active'
        );
$$;

create or replace function public.is_active_team_staff(
    p_team_id uuid
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
    select
        not public.is_pba_administrator_account()
        and exists (
            select 1
            from public.team_staff
            where team_id = p_team_id
              and user_id = (select auth.uid())
              and status = 'active'
        );
$$;

-- Protect the ordinary PL/pgSQL application functions.

do $$
declare
    v_function record;
    v_original text;
    v_updated text;
    v_count integer := 0;
begin
    for v_function in
        select
            p.oid,
            p.proname,
            l.lanname
        from pg_proc p
        join pg_namespace n
            on n.oid = p.pronamespace
        join pg_language l
            on l.oid = p.prolang
        where n.nspname = 'public'
          and p.prokind = 'f'
          and has_function_privilege(
              'authenticated',
              p.oid,
              'EXECUTE'
          )
          and p.proname not in (
              'is_pba_identity_reviewer',
              'is_pba_administrator_account',
              'get_pending_player_identity_reviews',
              'submit_independent_player_identity_review',
              'is_active_team_manager',
              'is_active_team_staff',
              'get_team_players_with_positions'
          )
    loop
        if v_function.lanname <> 'plpgsql' then
            raise exception
                'Unexpected function language for %.',
                v_function.proname;
        end if;

        v_original := pg_get_functiondef(v_function.oid);

        v_updated := regexp_replace(
            v_original,
            '(\mbegin\M)',
            E'\\1\n\n    if public.is_pba_administrator_account() then\n        raise exception ''Dedicated administrator accounts cannot perform ordinary PBA activities.'';\n    end if;\n',
            'i'
        );

        if v_updated = v_original then
            raise exception
                'Unable to protect function: %',
                v_function.proname;
        end if;

        execute v_updated;

        v_count := v_count + 1;
    end loop;

    if v_count <> 35 then
        raise exception
            'Expected 35 PL/pgSQL functions, found %. Migration cancelled.',
            v_count;
    end if;
end;
$$;

-- Protect the remaining SQL-language application function.
-- Preserve its existing return structure and ordering.

create or replace function public.get_team_players_with_positions(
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
    joined_at timestamp with time zone,
    left_at timestamp with time zone,
    additional_positions text[],
    registration_status text
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
    if public.is_pba_administrator_account() then
        raise exception
            'Dedicated administrator accounts cannot perform ordinary PBA activities.';
    end if;

    return query
    select
        p.player_id,
        p.membership_id,
        p.registration_number,
        p.first_name,
        p.last_name,
        p.date_of_birth,
        p.shirt_number,
        p."position",
        p.season,
        p.status,
        p.joined_at,
        p.left_at,
        m.additional_positions,
        i.registration_status
    from public.get_team_players(p_team_id) p
    join public.player_memberships m
        on m.id = p.membership_id
    join public.player_identities i
        on i.id = p.player_id
    order by
        case when p.status = 'active' then 0 else 1 end,
        p.last_name,
        p.first_name,
        p.player_id;
end;
$$;

commit;
