begin;

create function public.withdraw_team_club_request(
    p_request_id uuid,
    p_request_type text
)
returns void
language plpgsql
security definer
set search_path = ''
as $function$
declare
    v_user_id uuid := auth.uid();
    v_team_id uuid;

begin

    if v_user_id is null then
        raise exception 'You must be signed in.';
    end if;

    if p_request_type is null
       or p_request_type not in (
           'registrar_nomination',
           'club_affiliation'
       )
    then
        raise exception 'Invalid request type.';
    end if;

    -- Identify the team associated with the request.

    if p_request_type = 'registrar_nomination' then

        select n.team_id
        into v_team_id
        from public.club_registrar_nominations n
        where n.id = p_request_id
          and n.status = 'pending';

    else

        select r.team_id
        into v_team_id
        from public.club_team_affiliation_requests r
        where r.id = p_request_id
          and r.status = 'pending';

    end if;

    if v_team_id is null then
        raise exception 'Club request unavailable.';
    end if;

    -- Check manager authority before locking records.

    if not exists (
        select 1
        from public.team_staff ts
        where ts.team_id = v_team_id
          and ts.user_id = v_user_id
          and ts.role = 'manager'
          and ts.status = 'active'
    ) then
        raise exception 'Club request unavailable.';
    end if;

    -- Serialise changes against approval operations.

    perform 1
    from public.teams t
    where t.id = v_team_id
      and t.status = 'active'
      and t.club_id is null
    for update;

    if not found then
        raise exception 'Club request unavailable.';
    end if;

    -- Recheck manager authority after locking the team.

    perform 1
    from public.team_staff ts
    where ts.team_id = v_team_id
      and ts.user_id = v_user_id
      and ts.role = 'manager'
      and ts.status = 'active'
    for share;

    if not found then
        raise exception 'Club request unavailable.';
    end if;

    if p_request_type = 'registrar_nomination' then

        -- Withdraw the nomination.

        update public.club_registrar_nominations
        set status = 'withdrawn'
        where id = p_request_id
          and team_id = v_team_id
          and status = 'pending';

        if not found then
            raise exception 'Club request unavailable.';
        end if;

        -- Withdraw any associated pending acceptance.

        update public.club_registrar_acceptances
        set status = 'withdrawn'
        where nomination_id = p_request_id
          and status = 'pending';

    else

        -- Withdraw the team affiliation request.

        update public.club_team_affiliation_requests
        set status = 'withdrawn'
        where id = p_request_id
          and team_id = v_team_id
          and status = 'pending';

        if not found then
            raise exception 'Club request unavailable.';
        end if;

    end if;

end;
$function$;


revoke all on function
public.withdraw_team_club_request(uuid, text)
from public, anon, authenticated;


grant execute on function
public.withdraw_team_club_request(uuid, text)
to authenticated;


commit;
