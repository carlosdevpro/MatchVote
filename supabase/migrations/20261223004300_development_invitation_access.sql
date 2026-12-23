begin;

create table public.development_invitation_accounts (
    user_id uuid primary key references public.profiles(id) on delete cascade,
    can_send boolean not null default false,
    can_receive boolean not null default false
);
alter table public.development_invitation_accounts enable row level security;
revoke all on public.development_invitation_accounts from public, anon, authenticated;

create or replace function public.create_development_player_invitation(
    p_membership_id uuid, p_email text, p_relationship text
) returns table(invitation_id uuid, invitation_token text, invitation_expires_at timestamptz)
language plpgsql security definer set search_path = '' as $$
declare
    m public.player_memberships%rowtype;
    v_season text;
begin
    if not exists (select 1 from public.development_invitation_accounts a where a.user_id = auth.uid() and a.can_send) then
        raise exception 'Development invitation access unavailable.';
    end if;
    if p_relationship is null or p_relationship not in ('self','parent','guardian') or not exists (
        select 1 from public.development_invitation_accounts a join auth.users u on u.id = a.user_id
        where a.can_receive and u.email_confirmed_at is not null and lower(trim(u.email)) = lower(trim(p_email))
    ) then raise exception 'Development recipient unavailable.'; end if;
    select * into m from public.player_memberships where id = p_membership_id;
    if not found then raise exception 'Membership unavailable.'; end if;
    select season into v_season from public.teams where id = m.team_id and status = 'active' for update;
    if not found or not public.is_active_team_manager(m.team_id) then raise exception 'Manager authority required.'; end if;
    select * into m from public.player_memberships where id = p_membership_id and status = 'active' and season = v_season for update;
    if not found then raise exception 'Membership unavailable.'; end if;
    if not exists (select 1 from public.player_identities p where p.id = m.player_id and p.status = 'active' and p.registration_status in ('pending','review_required') and p.registration_number is null) then
        raise exception 'Provisional player required.';
    end if;
    if (select count(*) from public.player_account_invitations i where i.invited_by = auth.uid() and i.created_at > now() - interval '1 hour') >= 20 then
        raise exception 'Development invitation limit reached.';
    end if;
    return query select * from public.create_player_account_invitation(m.player_id,p_email,p_relationship,m.team_id);
end;
$$;
revoke all on function public.create_development_player_invitation(uuid,text,text) from public, anon, authenticated;
grant execute on function public.create_development_player_invitation(uuid,text,text) to authenticated;
notify pgrst, 'reload schema';
commit;
