begin;

create function public.require_invitation_email_verification(
    p_team_invitation_id uuid,
    p_player_invitation_id uuid
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_user uuid := auth.uid();
    v_email text;
begin
    if v_user is null
        or num_nonnulls(
            p_team_invitation_id,
            p_player_invitation_id
        ) <> 1
    then
        raise exception 'Verification required.';
    end if;

    select lower(trim(u.email))
    into v_email
    from auth.users u
    join public.development_invitation_accounts a
        on a.user_id = u.id
        and a.can_receive
    where u.id = v_user
    and u.email_confirmed_at is not null
    for share of u, a;

    if not found or v_email is null then
        raise exception 'Verification required.';
    end if;

    perform 1
    from public.invitation_email_verifications v
    where v.recipient_user_id = v_user
    and v.recipient_email = v_email
    and v.invalidated_at is null
    and v.verified_at is not null
    and v.verified_at >
        clock_timestamp() - interval '30 minutes'
    and (
        (
            p_team_invitation_id is not null
            and v.team_invitation_id = p_team_invitation_id
        )
        or
        (
            p_player_invitation_id is not null
            and v.player_invitation_id = p_player_invitation_id
        )
    )
    for update of v;

    if not found then
        raise exception 'Email verification required.';
    end if;
end;
$$;

revoke all on function
    public.require_invitation_email_verification(uuid, uuid)
from public, anon, authenticated;


create or replace function
    public.accept_development_player_invitation(
        p_token text
    )
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_invitation_id uuid;
    v_result uuid;
begin
    v_invitation_id :=
        public.check_development_invitation(p_token);

    perform public.require_invitation_email_verification(
        null,
        v_invitation_id
    );

    v_result :=
        public.accept_player_account_invitation(p_token);

    update public.invitation_email_verifications
    set invalidated_at = clock_timestamp()
    where player_invitation_id = v_invitation_id
    and invalidated_at is null;

    return v_result;
end;
$$;


create or replace function
    public.reconcile_development_player_invitation(
        p_token text,
        p_permanent_player_id uuid
    )
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_invitation_id uuid;
    v_result uuid;
begin
    v_invitation_id :=
        public.check_development_invitation(p_token);

    perform public.require_invitation_email_verification(
        null,
        v_invitation_id
    );

    v_result := public.reconcile_invited_player(
        p_token,
        p_permanent_player_id
    );

    update public.invitation_email_verifications
    set invalidated_at = clock_timestamp()
    where player_invitation_id = v_invitation_id
    and invalidated_at is null;

    return v_result;
end;
$$;


revoke all on function
    public.accept_development_player_invitation(text)
from public, anon, authenticated;

revoke all on function
    public.reconcile_development_player_invitation(text, uuid)
from public, anon, authenticated;

grant execute on function
    public.accept_development_player_invitation(text)
to authenticated;

grant execute on function
    public.reconcile_development_player_invitation(text, uuid)
to authenticated;

notify pgrst, 'reload schema';

commit;
