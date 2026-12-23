begin;

create function public.preview_development_team_player_invitation(
    p_token text
)
returns table(
    invitation_id uuid,
    team_id uuid,
    team_name text,
    season text,
    relationship text,
    expires_at timestamptz
)
language plpgsql
security definer
set search_path = ''
as $$
begin
    if auth.uid() is null
        or p_token is null
        or p_token !~ '^[0-9a-f]{64}$'
    then
        raise exception 'Invitation unavailable.';
    end if;

    return query
    select
        i.id,
        t.id,
        t.name::text,
        i.season,
        i.relationship,
        i.expires_at
    from public.team_player_invitations i
    join public.teams t
        on t.id = i.team_id
        and t.season = i.season
        and t.status = 'active'
    join auth.users u
        on u.id = i.recipient_user_id
        and u.id = auth.uid()
        and u.email_confirmed_at is not null
        and lower(trim(u.email)) = i.invited_email
    join public.development_invitation_accounts r
        on r.user_id = u.id
        and r.can_receive
    join public.development_invitation_accounts s
        on s.user_id = i.invited_by
        and s.can_send
    where i.token_hash = pg_catalog.encode(
        extensions.digest(p_token, 'sha256'),
        'hex'
    )
    and i.status = 'pending'
    and i.expires_at > now()
    and exists (
        select 1
        from public.team_staff st
        where st.team_id = i.team_id
        and st.user_id = i.invited_by
        and st.role = 'manager'
        and st.status = 'active'
    );

    if not found then
        raise exception 'Invitation unavailable.';
    end if;
end;
$$;

revoke all on function
    public.preview_development_team_player_invitation(text)
from public, anon, authenticated;

grant execute on function
    public.preview_development_team_player_invitation(text)
to authenticated;

notify pgrst, 'reload schema';

commit;
