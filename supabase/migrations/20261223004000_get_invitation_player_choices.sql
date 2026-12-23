begin;

create or replace function public.get_invitation_player_choices(p_token text)
returns table (
    player_id uuid,
    registration_number text,
    first_name text,
    last_name text,
    details_match boolean
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
    v_email text;
    v_source public.player_identities%rowtype;
    v_invitation public.player_account_invitations%rowtype;
begin
    if auth.uid() is null then
        raise exception 'You must be signed in.';
    end if;

    select lower(trim(u.email)) into v_email
    from auth.users u
    where u.id = auth.uid()
      and u.email_confirmed_at is not null;

    if v_email is null or p_token is null
       or p_token !~ '^[0-9a-f]{64}$' then
        raise exception 'Invitation unavailable.';
    end if;

    select i.* into v_invitation
    from public.player_account_invitations i
    where i.token_hash = pg_catalog.encode(
        extensions.digest(p_token, 'sha256'), 'hex')
      and i.invited_email = v_email
      and i.status = 'pending'
      and i.expires_at > now()
      and i.relationship in ('self', 'parent', 'guardian');

    if not found then
        raise exception 'Invitation unavailable.';
    end if;

    select p.* into v_source
    from public.player_identities p
    where p.id = v_invitation.player_id
      and p.status = 'active'
      and p.registration_status in ('pending', 'review_required');

    if not found or not exists (
        select 1
        from public.player_memberships m
        join public.teams t on t.id = m.team_id
        join public.team_staff s on s.team_id = t.id
        where m.player_id = v_invitation.player_id
          and m.team_id = v_invitation.team_id
          and m.status = 'active'
          and m.season = t.season
          and t.status = 'active'
          and s.user_id = v_invitation.invited_by
          and s.status = 'active'
          and s.role in ('manager', 'assistant_manager')
    ) then
        raise exception 'Invitation unavailable.';
    end if;

    return query
    select p.id, p.registration_number, p.first_name, p.last_name,
        (lower(trim(p.first_name)) = lower(trim(v_source.first_name))
         and lower(trim(p.last_name)) = lower(trim(v_source.last_name))
         and p.date_of_birth = v_source.date_of_birth)
    from public.player_identities p
    where p.status = 'active'
      and p.registration_status = 'verified'
      and p.id <> v_source.id
      and (
          (v_invitation.relationship = 'self'
           and public.is_authorised_independent_player(p.id))
          or
          (v_invitation.relationship in ('parent', 'guardian')
           and public.is_authorised_player_guardian(p.id))
      )
    order by p.last_name, p.first_name, p.id;
end;
$$;

revoke all on function public.get_invitation_player_choices(text)
from public, anon, authenticated;

-- Keep disabled until the invitation workflow is ready.
notify pgrst, 'reload schema';

commit;
