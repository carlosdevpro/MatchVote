begin;

-- ==========================================
-- 075: SECURE REGISTRAR REQUEST RETRIEVAL
-- ==========================================

-- MANAGER: TEAM CLUB REQUEST STATUS

create or replace function public.get_team_club_requests(
    p_team_id uuid
)
returns table (
    request_id uuid,
    request_type text,
    club_id uuid,
    club_name text,
    registrar_name text,
    registrar_email text,
    status text,
    created_at timestamptz,
    reviewed_at timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin

    if auth.uid() is null
       or not exists (
           select 1
           from public.team_staff ts
           join public.teams t
               on t.id = ts.team_id
           where ts.team_id = p_team_id
             and ts.user_id = auth.uid()
             and ts.role = 'manager'
             and ts.status = 'active'
             and t.status = 'active'
       )
    then
        raise exception 'Team manager permission required.';
    end if;

    return query

    select
        n.id,
        'registrar_nomination'::text,
        n.club_id,
        n.proposed_club_name,
        n.registrar_name,
        n.registrar_email,
        case
            when n.status = 'pending'
             and exists (
                 select 1
                 from public.club_registrar_acceptances a
                 where a.nomination_id = n.id
                   and a.status = 'pending'
             )
            then 'awaiting_pba_authorisation'
            when n.status = 'pending'
            then 'awaiting_registrar_acceptance'
            else n.status
        end,
        n.created_at,
        n.reviewed_at
    from public.club_registrar_nominations n
    where n.team_id = p_team_id

    union all

    select
        r.id,
        'club_affiliation'::text,
        r.club_id,
        c.name,
        null::text,
        null::text,
        r.status,
        r.created_at,
        r.reviewed_at
    from public.club_team_affiliation_requests r
    join public.clubs c
        on c.id = r.club_id
    where r.team_id = p_team_id

    order by 8 desc;

end;
$$;


-- REGISTRAR: OWN PENDING NOMINATIONS

create or replace function public.get_my_club_registrar_nominations()
returns table (
    nomination_id uuid,
    team_name text,
    age_group text,
    season text,
    proposed_club_name text,
    registrar_name text,
    status text,
    created_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$

    select
        n.id,
        t.name,
        t.age_group,
        t.season,
        n.proposed_club_name,
        n.registrar_name,
        case
            when exists (
                select 1
                from public.club_registrar_acceptances a
                where a.nomination_id = n.id
                  and a.user_id = auth.uid()
                  and a.accepted_email = n.registrar_email
                  and a.status = 'pending'
            )
            then 'awaiting_pba_authorisation'
            else 'awaiting_acceptance'
        end,
        n.created_at
    from public.club_registrar_nominations n
    join public.teams t
        on t.id = n.team_id
    join auth.users u
        on u.id = auth.uid()
    where u.email_confirmed_at is not null
      and lower(trim(u.email)) = n.registrar_email
      and n.status = 'pending'
      and n.nominated_by <> auth.uid()
      and t.status = 'active'
      and t.club_id is null
      and exists (
          select 1
          from public.team_staff ts
          where ts.team_id = t.id
            and ts.user_id = n.nominated_by
            and ts.role = 'manager'
            and ts.status = 'active'
      )
      and not exists (
          select 1
          from public.team_staff ts
          where ts.team_id = t.id
            and ts.user_id = auth.uid()
            and ts.status = 'active'
      )
      and not exists (
          select 1
          from public.club_registrar_acceptances a
          where a.nomination_id = n.id
            and (
                a.user_id <> auth.uid()
                or a.accepted_email <> n.registrar_email
                or a.status <> 'pending'
            )
      )
    order by n.created_at desc;

$$;


-- REGISTRAR: PENDING CLUB AFFILIATION REQUESTS

create or replace function public.get_my_club_affiliation_requests()
returns table (
    request_id uuid,
    club_id uuid,
    club_name text,
    team_id uuid,
    team_name text,
    age_group text,
    season text,
    requested_by_name text,
    created_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$

    select
        r.id,
        c.id,
        c.name,
        t.id,
        t.name,
        t.age_group,
        t.season,
        trim(concat_ws(' ', p.first_name, p.last_name)),
        r.created_at
    from public.club_team_affiliation_requests r
    join public.clubs c
        on c.id = r.club_id
    join public.teams t
        on t.id = r.team_id
    join public.profiles p
        on p.id = r.requested_by
    join public.club_registrars cr
        on cr.club_id = c.id
       and cr.user_id = auth.uid()
    join auth.users u
        on u.id = cr.user_id
    where cr.status = 'active'
      and u.email_confirmed_at is not null
      and lower(trim(u.email)) = cr.registrar_email
      and c.status = 'active'
      and t.status = 'active'
      and t.club_id is null
      and r.status = 'pending'
      and r.requested_by <> auth.uid()
      and exists (
          select 1
          from public.team_staff ts
          where ts.team_id = t.id
            and ts.user_id = r.requested_by
            and ts.role = 'manager'
            and ts.status = 'active'
      )
      and not exists (
          select 1
          from public.team_staff ts
          where ts.team_id = t.id
            and ts.user_id = auth.uid()
            and ts.status = 'active'
      )
    order by r.created_at;

$$;


-- PBA: PENDING INDEPENDENT REGISTRAR REVIEWS

create or replace function public.get_pending_club_registrar_reviews()
returns table (
    acceptance_id uuid,
    nomination_id uuid,
    proposed_club_name text,
    registrar_name text,
    registrar_email text,
    team_name text,
    age_group text,
    season text,
    nominated_by_name text,
    accepted_at timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin

    if auth.uid() is null
       or not exists (
           select 1
           from public.club_authorisation_officers o
           where o.user_id = auth.uid()
             and o.status = 'active'
       )
    then
        raise exception
            'PBA club authorisation permission required.';
    end if;

    return query

    select
        a.id,
        n.id,
        n.proposed_club_name,
        n.registrar_name,
        a.accepted_email,
        t.name,
        t.age_group,
        t.season,
        trim(concat_ws(' ', p.first_name, p.last_name)),
        a.accepted_at
    from public.club_registrar_acceptances a
    join public.club_registrar_nominations n
        on n.id = a.nomination_id
    join public.teams t
        on t.id = n.team_id
    join public.profiles p
        on p.id = n.nominated_by
    join auth.users u
        on u.id = a.user_id
    where a.status = 'pending'
      and n.status = 'pending'
      and a.authority_declared = true
      and u.email_confirmed_at is not null
      and lower(trim(u.email)) = a.accepted_email
      and a.accepted_email = n.registrar_email
      and t.status = 'active'
      and t.club_id is null
      and a.user_id <> auth.uid()
      and n.nominated_by <> auth.uid()
      and a.user_id <> n.nominated_by
      and exists (
          select 1
          from public.team_staff ts
          where ts.team_id = t.id
            and ts.user_id = n.nominated_by
            and ts.role = 'manager'
            and ts.status = 'active'
      )
      and not exists (
          select 1
          from public.team_staff ts
          where ts.team_id = t.id
            and ts.user_id in (auth.uid(), a.user_id)
            and ts.status = 'active'
      )
    order by a.accepted_at;

end;
$$;


-- ==========================================
-- FUNCTION PERMISSIONS
-- ==========================================

revoke all on function
    public.get_team_club_requests(uuid)
from public, anon, authenticated;

revoke all on function
    public.get_my_club_registrar_nominations()
from public, anon, authenticated;

revoke all on function
    public.get_my_club_affiliation_requests()
from public, anon, authenticated;

revoke all on function
    public.get_pending_club_registrar_reviews()
from public, anon, authenticated;

grant execute on function
    public.get_team_club_requests(uuid)
to authenticated;

grant execute on function
    public.get_my_club_registrar_nominations()
to authenticated;

grant execute on function
    public.get_my_club_affiliation_requests()
to authenticated;

grant execute on function
    public.get_pending_club_registrar_reviews()
to authenticated;

commit;
