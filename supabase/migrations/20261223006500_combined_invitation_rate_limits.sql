begin;

create index if not exists
    team_player_invitations_sender_created_idx
on public.team_player_invitations (
    invited_by,
    created_at desc
);

create index if not exists
    player_account_invitations_sender_created_idx
on public.player_account_invitations (
    invited_by,
    created_at desc
);


create function public.enforce_combined_invitation_rate_limit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_now timestamptz;
    v_count bigint;
begin
    if new.invited_by is null then
        raise exception 'Invitation sender required.';
    end if;

    -- Serialize invitation creation by sender.

    perform pg_catalog.pg_advisory_xact_lock(
        pg_catalog.hashtextextended(
            'pba-invitation-sender:' ||
            new.invited_by::text,
            0
        )
    );

    v_now := clock_timestamp();

    -- Count all invitations, including cancelled,
    -- expired and previously accepted invitations.

    select
        (
            select count(*)
            from public.team_player_invitations i
            where i.invited_by = new.invited_by
            and i.created_at >
                v_now - interval '60 minutes'
        )
        +
        (
            select count(*)
            from public.player_account_invitations i
            where i.invited_by = new.invited_by
            and i.created_at >
                v_now - interval '60 minutes'
        )
    into v_count;

    if v_count >= 20 then
        raise exception
            'Invitation sending limit reached. Please try again later.';
    end if;

    return new;
end;
$$;


create trigger enforce_team_invitation_rate_limit
before insert
on public.team_player_invitations
for each row
execute function
    public.enforce_combined_invitation_rate_limit();


create trigger enforce_player_invitation_rate_limit
before insert
on public.player_account_invitations
for each row
execute function
    public.enforce_combined_invitation_rate_limit();


revoke all on function
    public.enforce_combined_invitation_rate_limit()
from public, anon, authenticated;


-- Acquire the sender lock before other invitation
-- creation and resend operations.

do $migration$
declare
    v_function regprocedure;
    v_definition text;
    v_marker text := E'\nbegin\n';
    v_replacement text := $body$
begin
    if auth.uid() is not null then
        perform pg_catalog.pg_advisory_xact_lock(
            pg_catalog.hashtextextended(
                'pba-invitation-sender:' ||
                auth.uid()::text,
                0
            )
        );
    end if;
$body$;
begin
    foreach v_function in array array[
        'public.create_development_player_invitation(uuid,text,text)'::regprocedure,
        'public.create_development_team_player_invitation(uuid,text,text)'::regprocedure,
        'public.resend_development_player_invitation(uuid,text)'::regprocedure
    ]
    loop

        select pg_catalog.pg_get_functiondef(v_function)
        into v_definition;

        if strpos(v_definition, v_marker) = 0 then
            raise exception
                'Unexpected invitation function definition: %',
                v_function;
        end if;

        if strpos(
            v_definition,
            'pba-invitation-sender:'
        ) > 0 then
            raise exception
                'Invitation sender lock already present: %',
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

notify pgrst, 'reload schema';

commit;
