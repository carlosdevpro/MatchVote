begin;

-- ==========================================
-- 072: SECURE CLUB REGISTRAR ACCEPTANCE
-- ==========================================

create or replace function public.accept_club_registrar_nomination(
    p_nomination_id uuid,
    p_authority_declared boolean
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_user_id uuid := auth.uid();
    v_email text;
    v_team_id uuid;
    v_nomination public.club_registrar_nominations%rowtype;
    v_acceptance_id uuid;
begin

    if v_user_id is null then
        raise exception 'You must be signed in.';
    end if;

    if p_authority_declared is distinct from true then
        raise exception
            'You must confirm your authority to represent the club.';
    end if;

    select lower(trim(u.email))
    into v_email
    from auth.users u
    where u.id = v_user_id
      and u.email_confirmed_at is not null
    for share;

    if v_email is null then
        raise exception 'A verified email address is required.';
    end if;

    if not exists (
        select 1
        from public.profiles p
        where p.id = v_user_id
    ) then
        raise exception 'Complete your account profile first.';
    end if;

    select n.team_id
    into v_team_id
    from public.club_registrar_nominations n
    where n.id = p_nomination_id
      and n.registrar_email = v_email
      and n.status = 'pending';

    if not found then
        raise exception 'Nomination unavailable.';
    end if;

    -- Lock the team before the nomination.

    perform 1
    from public.teams t
    where t.id = v_team_id
      and t.status = 'active'
      and t.club_id is null
    for update;

    if not found then
        raise exception 'Nomination unavailable.';
    end if;

    select n.*
    into v_nomination
    from public.club_registrar_nominations n
    where n.id = p_nomination_id
      and n.team_id = v_team_id
      and n.registrar_email = v_email
      and n.status = 'pending'
    for update;

    if not found then
        raise exception 'Nomination unavailable.';
    end if;

    if v_nomination.nominated_by = v_user_id then
        raise exception
            'You cannot accept your own nomination.';
    end if;

    -- Confirm the nominating manager remains authorised.

    perform 1
    from public.team_staff ts
    where ts.team_id = v_team_id
      and ts.user_id = v_nomination.nominated_by
      and ts.role = 'manager'
      and ts.status = 'active'
    for share;

    if not found then
        raise exception 'Nomination unavailable.';
    end if;

    -- Prevent conflicts of interest.

    if exists (
        select 1
        from public.team_staff ts
        where ts.team_id = v_team_id
          and ts.user_id = v_user_id
          and ts.status = 'active'
    ) then
        raise exception
            'An independent club official is required.';
    end if;

    -- Repeated acceptance returns the existing record.

    select a.id
    into v_acceptance_id
    from public.club_registrar_acceptances a
    where a.nomination_id = p_nomination_id
      and a.user_id = v_user_id
      and a.accepted_email = v_email
      and a.status = 'pending';

    if found then
        return v_acceptance_id;
    end if;

    if exists (
        select 1
        from public.club_registrar_acceptances a
        where a.nomination_id = p_nomination_id
    ) then
        raise exception 'Nomination unavailable.';
    end if;

    insert into public.club_registrar_acceptances (
        nomination_id,
        user_id,
        accepted_email,
        authority_declared
    )
    values (
        p_nomination_id,
        v_user_id,
        v_email,
        true
    )
    returning id into v_acceptance_id;

    return v_acceptance_id;

end;
$$;

-- ==========================================
-- FUNCTION PERMISSIONS
-- ==========================================

revoke all on function
    public.accept_club_registrar_nomination(uuid, boolean)
from public, anon, authenticated;

grant execute on function
    public.accept_club_registrar_nomination(uuid, boolean)
to authenticated;

commit;
