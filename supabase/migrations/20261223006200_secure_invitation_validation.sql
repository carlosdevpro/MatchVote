begin;

create function public.validate_development_invitation_link(
    p_token text,
    p_invitation_type text
)
returns table(
    invitation_id uuid,
    invitation_type text
)
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_user uuid := auth.uid();
    v_invitation_id uuid;
begin
    if v_user is null
        or p_token is null
        or p_token !~ '^[a-f0-9]{64}$'
        or p_invitation_type is null
        or p_invitation_type not in ('team','player')
    then
        raise exception 'Invitation unavailable.';
    end if;

    if p_invitation_type = 'team' then

        select i.invitation_id
        into v_invitation_id
        from public.preview_development_team_player_invitation(
            p_token
        ) i;

    else

        v_invitation_id :=
            public.check_development_invitation(p_token);

    end if;

    if v_invitation_id is null then
        raise exception 'Invitation unavailable.';
    end if;

    return query
    select
        v_invitation_id,
        p_invitation_type;
end;
$$;


revoke all on function
    public.validate_development_invitation_link(text, text)
from public, anon, authenticated;

grant execute on function
    public.validate_development_invitation_link(text, text)
to authenticated;


do $$
declare
    v_function record;
begin
    for v_function in

        select
            n.nspname as schema_name,
            p.proname as function_name,
            pg_catalog.pg_get_function_identity_arguments(
                p.oid
            ) as function_arguments
        from pg_catalog.pg_proc p
        join pg_catalog.pg_namespace n
            on n.oid = p.pronamespace
        where n.nspname = 'public'
        and p.prokind = 'f'
        and p.proname in (
            'preview_player_account_invitation',
            'preview_development_player_invitation',
            'get_player_invitation_preview',
            'get_development_player_invitation_preview',
            'get_invitation_player_choices',
            'accept_player_account_invitation',
            'reconcile_invited_player',
            'create_player_account_invitation',
            'check_development_invitation',
            'require_invitation_email_verification'
        )

    loop

        execute format(
            'revoke all on function %I.%I(%s)
             from public, anon, authenticated',
            v_function.schema_name,
            v_function.function_name,
            v_function.function_arguments
        );

    end loop;
end;
$$;


revoke all on function
    public.issue_invitation_verification_code(
        uuid, uuid, uuid, text
    )
from public, anon, authenticated;

revoke all on function
    public.validate_invitation_verification_code(
        uuid, uuid, text, text
    )
from public, anon, authenticated;


grant execute on function
    public.issue_invitation_verification_code(
        uuid, uuid, uuid, text
    )
to service_role;

grant execute on function
    public.validate_invitation_verification_code(
        uuid, uuid, text, text
    )
to service_role;


create function public.invalidate_closed_invitation_verifications()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
    if new.status is not distinct from old.status
        or new.status = 'pending'
    then
        return new;
    end if;

    if tg_table_name = 'team_player_invitations' then

        update public.invitation_email_verifications
        set invalidated_at = clock_timestamp()
        where team_invitation_id = new.id
        and invalidated_at is null;

    elsif tg_table_name = 'player_account_invitations' then

        update public.invitation_email_verifications
        set invalidated_at = clock_timestamp()
        where player_invitation_id = new.id
        and invalidated_at is null;

    end if;

    return new;
end;
$$;


create trigger invalidate_closed_team_invitation_verifications
after update of status
on public.team_player_invitations
for each row
execute function
    public.invalidate_closed_invitation_verifications();


create trigger invalidate_closed_player_invitation_verifications
after update of status
on public.player_account_invitations
for each row
execute function
    public.invalidate_closed_invitation_verifications();


revoke all on function
    public.invalidate_closed_invitation_verifications()
from public, anon, authenticated;


update public.invitation_email_verifications v
set invalidated_at = clock_timestamp()
where v.invalidated_at is null
and (
    exists (
        select 1
        from public.team_player_invitations i
        where i.id = v.team_invitation_id
        and (
            i.status <> 'pending'
            or i.expires_at <= clock_timestamp()
        )
    )
    or exists (
        select 1
        from public.player_account_invitations i
        where i.id = v.player_invitation_id
        and (
            i.status <> 'pending'
            or i.expires_at <= clock_timestamp()
        )
    )
);

notify pgrst, 'reload schema';

commit;
