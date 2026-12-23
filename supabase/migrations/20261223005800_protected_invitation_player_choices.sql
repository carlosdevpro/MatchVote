begin;

create or replace function
    public.get_development_invitation_choices(
        p_token text
    )
returns table(
    player_id uuid,
    registration_number text,
    first_name text,
    last_name text,
    details_match boolean
)
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_invitation_id uuid;
begin
    v_invitation_id :=
        public.check_development_invitation(p_token);

    perform public.require_invitation_email_verification(
        null,
        v_invitation_id
    );

    return query
    select
        c.player_id,
        c.registration_number,
        c.first_name,
        c.last_name,
        c.details_match
    from public.get_invitation_player_choices(p_token) c;
end;
$$;


create function public.get_team_invitation_player_choices(
    p_token text
)
returns table(
    player_id uuid,
    registration_number text,
    first_name text,
    last_name text
)
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_user uuid := auth.uid();
    v_invitation_id uuid;
    v_team_id uuid;
    v_season text;
    v_relationship text;
begin
    select
        i.invitation_id,
        i.team_id,
        i.season,
        i.relationship
    into
        v_invitation_id,
        v_team_id,
        v_season,
        v_relationship
    from public.preview_development_team_player_invitation(
        p_token
    ) i;

    if not found then
        raise exception 'Invitation unavailable.';
    end if;

    perform public.require_invitation_email_verification(
        v_invitation_id,
        null
    );

    return query
    select
        p.id,
        p.registration_number,
        p.first_name,
        p.last_name
    from public.player_identities p
    join public.player_account_links l
        on l.player_id = p.id
        and l.user_id = v_user
        and l.relationship = v_relationship
        and l.status = 'active'
        and l.approved_at is not null
    where p.status = 'active'
    and p.registration_status = 'verified'
    and p.registration_number is not null
    and (
        (
            v_relationship = 'self'
            and public.is_authorised_independent_player(p.id)
        )
        or
        (
            v_relationship in ('parent','guardian')
            and public.is_authorised_player_guardian(p.id)
        )
    )
    and not exists (
        select 1
        from public.player_memberships m
        where m.player_id = p.id
        and m.team_id = v_team_id
        and m.season = v_season
    )
    and not exists (
        select 1
        from public.player_membership_requests r
        where r.player_id = p.id
        and r.team_id = v_team_id
        and r.season = v_season
        and r.status = 'pending'
    )
    and not exists (
        select 1
        from public.team_invitation_registration_requests r
        where r.existing_player_id = p.id
        and r.team_id = v_team_id
        and r.season = v_season
        and r.status = 'pending'
    )
    order by p.last_name, p.first_name, p.id;
end;
$$;


create function public.get_verified_player_invitation_details(
    p_token text
)
returns table(
    invitation_id uuid,
    team_name text,
    season text,
    first_name text,
    last_name text,
    date_of_birth date,
    relationship text,
    expires_at timestamptz
)
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_invitation_id uuid;
begin
    v_invitation_id :=
        public.check_development_invitation(p_token);

    perform public.require_invitation_email_verification(
        null,
        v_invitation_id
    );

    return query
    select
        i.id,
        t.name,
        i.membership_season,
        p.first_name,
        p.last_name,
        p.date_of_birth,
        i.relationship,
        i.expires_at
    from public.player_account_invitations i
    join public.player_identities p
        on p.id = i.player_id
        and p.status = 'active'
    join public.teams t
        on t.id = i.team_id
        and t.status = 'active'
        and t.season = i.membership_season
    where i.id = v_invitation_id
    and i.status = 'pending'
    and i.expires_at > clock_timestamp();

    if not found then
        raise exception 'Invitation unavailable.';
    end if;
end;
$$;


revoke all on function
    public.get_development_invitation_choices(text)
from public, anon, authenticated;

revoke all on function
    public.get_team_invitation_player_choices(text)
from public, anon, authenticated;

revoke all on function
    public.get_verified_player_invitation_details(text)
from public, anon, authenticated;


grant execute on function
    public.get_development_invitation_choices(text)
to authenticated;

grant execute on function
    public.get_team_invitation_player_choices(text)
to authenticated;

grant execute on function
    public.get_verified_player_invitation_details(text)
to authenticated;

notify pgrst, 'reload schema';

commit;
