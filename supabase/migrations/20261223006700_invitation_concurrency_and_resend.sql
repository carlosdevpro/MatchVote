begin;

-- Record which invitations have already been replaced.

create table public.invitation_replacements (
    id uuid primary key default gen_random_uuid(),

    invitation_type text not null
        check (invitation_type in ('team','player')),

    original_invitation_id uuid not null,

    replacement_invitation_id uuid not null,

    replaced_by uuid not null
        references public.profiles(id)
        on delete restrict,

    created_at timestamptz not null
        default clock_timestamp(),

    unique (invitation_type, original_invitation_id),

    unique (invitation_type, replacement_invitation_id),

    check (
        original_invitation_id <>
        replacement_invitation_id
    )
);

alter table public.invitation_replacements
enable row level security;

revoke all on table public.invitation_replacements
from public, anon, authenticated;


-- Replace the resend function.

create or replace function
    public.resend_development_player_invitation(
        p_invitation_id uuid,
        p_invitation_type text
    )
returns table(
    invitation_id uuid,
    invitation_token text,
    invitation_expires_at timestamptz
)
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_user uuid := auth.uid();
    v_team_id uuid;
    v_membership_id uuid;
    v_season text;
    v_email text;
    v_relationship text;
    v_created_at timestamptz;
    v_status text;
    v_replacement record;
begin
    if v_user is null
        or p_invitation_id is null
        or p_invitation_type is null
        or p_invitation_type not in ('team','player')
    then
        raise exception 'Invitation unavailable.';
    end if;

    perform pg_catalog.pg_advisory_xact_lock(
        618230067::bigint
    );

    perform pg_catalog.pg_advisory_xact_lock(
        pg_catalog.hashtextextended(
            'pba-invitation-sender:' ||
            v_user::text,
            0
        )
    );

    if p_invitation_type = 'team' then

        select
            i.team_id,
            i.season,
            i.invited_email,
            i.relationship,
            i.created_at,
            i.status
        into
            v_team_id,
            v_season,
            v_email,
            v_relationship,
            v_created_at,
            v_status
        from public.team_player_invitations i
        where i.id = p_invitation_id;

    else

        select
            i.team_id,
            i.membership_id,
            i.membership_season,
            i.invited_email,
            i.relationship,
            i.created_at,
            i.status
        into
            v_team_id,
            v_membership_id,
            v_season,
            v_email,
            v_relationship,
            v_created_at,
            v_status
        from public.player_account_invitations i
        where i.id = p_invitation_id
        and i.relationship in (
            'self','parent','guardian'
        );

    end if;

    if not found
        or v_status not in ('pending','expired')
    then
        raise exception 'Invitation cannot be resent.';
    end if;

    perform 1
    from public.teams
    where id = v_team_id
    and season = v_season
    and status = 'active'
    for update;

    if not found then
        raise exception 'Team unavailable.';
    end if;

    perform 1
    from public.team_staff
    where team_id = v_team_id
    and user_id = v_user
    and role = 'manager'
    and status = 'active'
    for share;

    if not found then
        raise exception 'Manager authority required.';
    end if;

    perform 1
    from public.development_invitation_accounts
    where user_id = v_user
    and can_send
    for share;

    if not found then
        raise exception 'Development access unavailable.';
    end if;

    if exists (
        select 1
        from public.invitation_replacements r
        where r.invitation_type = p_invitation_type
        and r.original_invitation_id = p_invitation_id
    ) then
        raise exception
            'This invitation has already been replaced.';
    end if;

    if v_created_at >
        clock_timestamp() - interval '60 seconds'
    then
        raise exception 'Please wait before resending.';
    end if;

    if p_invitation_type = 'team' then

        select i.status
        into v_status
        from public.team_player_invitations i
        where i.id = p_invitation_id
        for update;

        if not found
            or v_status not in ('pending','expired')
        then
            raise exception 'Invitation cannot be resent.';
        end if;

        if exists (
            select 1
            from public.team_player_invitations i
            where i.team_id = v_team_id
            and i.season = v_season
            and i.invited_email = v_email
            and i.id <> p_invitation_id
            and i.created_at >= v_created_at
        ) then
            raise exception
                'A newer invitation exists. Use the latest invitation.';
        end if;

    else

        select i.status
        into v_status
        from public.player_account_invitations i
        where i.id = p_invitation_id
        for update;

        if not found
            or v_status not in ('pending','expired')
        then
            raise exception 'Invitation cannot be resent.';
        end if;

        if exists (
            select 1
            from public.player_account_invitations i
            where i.membership_id = v_membership_id
            and i.invited_email = v_email
            and i.id <> p_invitation_id
            and i.created_at >= v_created_at
        ) then
            raise exception
                'A newer invitation exists. Use the latest invitation.';
        end if;

    end if;

    if v_status = 'pending' then

        perform public.cancel_development_player_invitation(
            p_invitation_id,
            p_invitation_type
        );

    end if;

    if p_invitation_type = 'team' then

        select *
        into strict v_replacement
        from public.create_development_team_player_invitation(
            v_team_id,
            v_email,
            v_relationship
        );

    else

        select *
        into strict v_replacement
        from public.create_development_player_invitation(
            v_membership_id,
            v_email,
            v_relationship
        );

    end if;

    insert into public.invitation_replacements (
        invitation_type,
        original_invitation_id,
        replacement_invitation_id,
        replaced_by
    )
    values (
        p_invitation_type,
        p_invitation_id,
        v_replacement.invitation_id,
        v_user
    );

    return query
    select
        v_replacement.invitation_id,
        v_replacement.invitation_token,
        v_replacement.invitation_expires_at;
end;
$$;


-- Serialize invitation entry points before they
-- acquire individual team or verification locks.

do $migration$
declare
    v_function regprocedure;
    v_definition text;
    v_marker text := E'\nbegin\n';
    v_replacement text := $body$
begin
    perform pg_catalog.pg_advisory_xact_lock(
        618230067::bigint
    );
$body$;
begin
    foreach v_function in array array[
        'public.create_development_player_invitation(uuid,text,text)'::regprocedure,
        'public.create_development_team_player_invitation(uuid,text,text)'::regprocedure,
        'public.cancel_development_player_invitation(uuid,text)'::regprocedure,
        'public.accept_development_player_invitation(text)'::regprocedure,
        'public.reconcile_development_player_invitation(text,uuid)'::regprocedure,
        'public.submit_team_invitation_registration(text,uuid,text,text,date)'::regprocedure,
        'public.review_team_invitation_registration(uuid,boolean)'::regprocedure,
        'public.issue_invitation_verification_code(uuid,uuid,uuid,text)'::regprocedure,
        'public.validate_invitation_verification_code(uuid,uuid,text,text)'::regprocedure,
        'public.validate_development_invitation_link(text,text)'::regprocedure,
        'public.get_development_invitation_choices(text)'::regprocedure,
        'public.get_team_invitation_player_choices(text)'::regprocedure,
        'public.get_verified_player_invitation_details(text)'::regprocedure,
        'public.submit_independent_player_identity_review(uuid,text,boolean,boolean,boolean,boolean,boolean,text)'::regprocedure
    ]
    loop

        select pg_catalog.pg_get_functiondef(v_function)
        into v_definition;

        if strpos(v_definition, v_marker) = 0 then
            raise exception
                'Unexpected function definition: %',
                v_function;
        end if;

        if strpos(v_definition, '618230067') > 0 then
            raise exception
                'Invitation lock already present: %',
                v_function;
        end if;

        v_definition := overlay(
            v_definition
            placing v_replacement
            from strpos(v_definition, v_marker)
            for char_length(v_marker)
        );

        execute v_definition;

    end loop;
end;
$migration$;


revoke all on function
    public.resend_development_player_invitation(uuid,text)
from public, anon, authenticated;

grant execute on function
    public.resend_development_player_invitation(uuid,text)
to authenticated;


notify pgrst, 'reload schema';

commit;
