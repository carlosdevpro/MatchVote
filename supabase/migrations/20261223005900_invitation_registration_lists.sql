begin;

create function public.get_team_invitation_registration_requests(
    p_team_id uuid
)
returns table(
    request_id uuid,
    invitation_id uuid,
    player_id uuid,
    first_name text,
    last_name text,
    date_of_birth date,
    registration_number text,
    registration_type text,
    relationship text,
    submitted_by_name text,
    status text,
    submitted_at timestamptz,
    reviewed_at timestamptz,
    approved_membership_id uuid
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
    v_user uuid := auth.uid();
    v_season text;
begin
    if v_user is null then
        raise exception 'Manager authority required.';
    end if;

    select t.season
    into v_season
    from public.teams t
    join public.team_staff s
        on s.team_id = t.id
        and s.user_id = v_user
        and s.role = 'manager'
        and s.status = 'active'
    join public.development_invitation_accounts a
        on a.user_id = v_user
        and a.can_send
    where t.id = p_team_id
    and t.status = 'active';

    if not found then
        raise exception 'Manager authority required.';
    end if;

    return query
    select
        r.id,
        r.invitation_id,
        coalesce(r.existing_player_id, m.player_id),
        coalesce(p.first_name, r.first_name),
        coalesce(p.last_name, r.last_name),
        coalesce(p.date_of_birth, r.date_of_birth),
        p.registration_number,
        r.registration_type,
        r.relationship,
        concat_ws(' ', u.first_name, u.last_name),
        r.status,
        r.created_at,
        r.reviewed_at,
        r.approved_membership_id
    from public.team_invitation_registration_requests r
    join public.profiles u
        on u.id = r.submitted_by
    left join public.player_memberships m
        on m.id = r.approved_membership_id
    left join public.player_identities p
        on p.id = coalesce(
            r.existing_player_id,
            m.player_id
        )
    where r.team_id = p_team_id
    and r.season = v_season
    order by
        case when r.status = 'pending' then 0 else 1 end,
        r.created_at desc,
        r.id;
end;
$$;


create function public.get_team_outstanding_player_invitations(
    p_team_id uuid
)
returns table(
    invitation_id uuid,
    invitation_type text,
    player_id uuid,
    player_name text,
    recipient_email text,
    relationship text,
    status text,
    registration_request_status text,
    invited_by_name text,
    created_at timestamptz,
    expires_at timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
    v_user uuid := auth.uid();
    v_season text;
begin
    if v_user is null then
        raise exception 'Manager authority required.';
    end if;

    select t.season
    into v_season
    from public.teams t
    join public.team_staff s
        on s.team_id = t.id
        and s.user_id = v_user
        and s.role = 'manager'
        and s.status = 'active'
    join public.development_invitation_accounts a
        on a.user_id = v_user
        and a.can_send
    where t.id = p_team_id
    and t.status = 'active';

    if not found then
        raise exception 'Manager authority required.';
    end if;

    return query
    select
        q.invitation_id,
        q.invitation_type,
        q.player_id,
        q.player_name,
        q.recipient_email,
        q.relationship,
        q.status,
        q.registration_request_status,
        q.invited_by_name,
        q.created_at,
        q.expires_at
    from (
        select
            i.id as invitation_id,
            'team'::text as invitation_type,
            coalesce(r.existing_player_id, m.player_id)
                as player_id,
            case
                when p.id is not null
                then concat_ws(
                    ' ', p.first_name, p.last_name
                )
                when r.registration_type = 'new'
                then concat_ws(
                    ' ', r.first_name, r.last_name
                )
                else null::text
            end as player_name,
            i.invited_email as recipient_email,
            i.relationship,
            case
                when i.status = 'pending'
                    and i.expires_at <= now()
                then 'expired'
                else i.status
            end as status,
            r.status as registration_request_status,
            concat_ws(' ', u.first_name, u.last_name)
                as invited_by_name,
            i.created_at,
            i.expires_at
        from public.team_player_invitations i
        join public.profiles u
            on u.id = i.invited_by
        left join public.team_invitation_registration_requests r
            on r.invitation_id = i.id
        left join public.player_memberships m
            on m.id = r.approved_membership_id
        left join public.player_identities p
            on p.id = coalesce(
                r.existing_player_id,
                m.player_id
            )
        where i.team_id = p_team_id
        and i.season = v_season

        union all

        select
            i.id as invitation_id,
            'player'::text as invitation_type,
            i.player_id,
            concat_ws(' ', p.first_name, p.last_name)
                as player_name,
            i.invited_email as recipient_email,
            i.relationship,
            case
                when i.status = 'pending'
                    and i.expires_at <= now()
                then 'expired'
                else i.status
            end as status,
            null::text as registration_request_status,
            concat_ws(' ', u.first_name, u.last_name)
                as invited_by_name,
            i.created_at,
            i.expires_at
        from public.player_account_invitations i
        join public.player_identities p
            on p.id = i.player_id
        join public.profiles u
            on u.id = i.invited_by
        where i.team_id = p_team_id
        and i.membership_season = v_season
        and i.relationship in ('self','parent','guardian')
    ) q
    order by
        case when q.status = 'pending' then 0 else 1 end,
        q.created_at desc,
        q.invitation_id;
end;
$$;


create function public.get_my_team_invitation_registrations()
returns table(
    request_id uuid,
    team_id uuid,
    team_name text,
    season text,
    first_name text,
    last_name text,
    registration_type text,
    relationship text,
    status text,
    identity_verification_status text,
    submitted_at timestamptz,
    reviewed_at timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
    v_user uuid := auth.uid();
begin
    if v_user is null then
        raise exception 'Sign in required.';
    end if;

    return query
    select
        r.id,
        r.team_id,
        t.name,
        r.season,
        case
            when r.registration_type = 'new'
            then r.first_name
            when l.id is not null
            then p.first_name
            else null::text
        end,
        case
            when r.registration_type = 'new'
            then r.last_name
            when l.id is not null
            then p.last_name
            else null::text
        end,
        r.registration_type,
        r.relationship,
        r.status,
        v.status,
        r.created_at,
        r.reviewed_at
    from public.team_invitation_registration_requests r
    join public.teams t
        on t.id = r.team_id
    left join public.player_identities p
        on p.id = r.existing_player_id
        and p.status = 'active'
    left join public.player_account_links l
        on l.player_id = p.id
        and l.user_id = v_user
        and l.relationship = r.relationship
        and l.status = 'active'
        and l.approved_at is not null
    left join public.team_invitation_identity_reviews v
        on v.registration_request_id = r.id
    where r.submitted_by = v_user
    order by r.created_at desc, r.id;
end;
$$;


revoke all on function
    public.get_team_invitation_registration_requests(uuid)
from public, anon, authenticated;

revoke all on function
    public.get_team_outstanding_player_invitations(uuid)
from public, anon, authenticated;

revoke all on function
    public.get_my_team_invitation_registrations()
from public, anon, authenticated;


grant execute on function
    public.get_team_invitation_registration_requests(uuid)
to authenticated;

grant execute on function
    public.get_team_outstanding_player_invitations(uuid)
to authenticated;

grant execute on function
    public.get_my_team_invitation_registrations()
to authenticated;

notify pgrst, 'reload schema';

commit;
