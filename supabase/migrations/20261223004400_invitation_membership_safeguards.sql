begin;

alter table public.player_account_invitations
 add column membership_id uuid references public.player_memberships(id) on delete restrict,
 add column membership_season text;
alter table public.player_account_invitations add constraint invitation_membership_required
 check (relationship = 'junior' or (membership_id is not null and membership_season is not null));

create function public.bind_invitation_membership() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
 if new.relationship = 'junior' then raise exception 'Junior invitations are disabled.'; end if;
 select m.id,m.season into new.membership_id,new.membership_season
 from public.player_memberships m join public.teams t on t.id=m.team_id
 where m.player_id=new.player_id and m.team_id=new.team_id and m.season=t.season
 and m.status='active' and t.status='active';
 if not found then raise exception 'Membership unavailable.'; end if;
 return new;
end; $$;
create trigger bind_invitation_membership before insert on public.player_account_invitations
for each row execute function public.bind_invitation_membership();
revoke all on function public.bind_invitation_membership() from public,anon,authenticated;

create function public.check_development_invitation(p_token text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare i public.player_account_invitations%rowtype;
begin
 if p_token is null or p_token !~ '^[0-9a-f]{64}$' or auth.uid() is null then raise exception 'Invitation unavailable.'; end if;
 select x.* into i from public.player_account_invitations x
 join auth.users u on u.id=auth.uid() and u.email_confirmed_at is not null and lower(trim(u.email))=x.invited_email
 join public.development_invitation_accounts a on a.user_id=u.id and a.can_receive
 where x.token_hash=pg_catalog.encode(extensions.digest(p_token,'sha256'),'hex')
 and x.status='pending' and x.expires_at>now() and x.relationship in ('self','parent','guardian');
 if not found then raise exception 'Invitation unavailable.'; end if;
 perform 1 from public.teams where id=i.team_id and season=i.membership_season and status='active' for update;
 if not found then raise exception 'Invitation unavailable.'; end if;
 perform 1 from public.team_staff where team_id=i.team_id and user_id=i.invited_by and role='manager' and status='active' for update;
 if not found then raise exception 'Invitation unavailable.'; end if;
 perform 1 from public.development_invitation_accounts where user_id=i.invited_by and can_send for share;
 if not found then raise exception 'Invitation unavailable.'; end if;
 perform 1 from public.player_memberships where id=i.membership_id and player_id=i.player_id and team_id=i.team_id and season=i.membership_season and status='active' for update;
 if not found then raise exception 'Invitation unavailable.'; end if;
 return i.id;
end; $$;
revoke all on function public.check_development_invitation(text) from public,anon,authenticated;

create function public.get_development_invitation_choices(p_token text)
returns table(player_id uuid,registration_number text,first_name text,last_name text,details_match boolean)
language plpgsql security definer set search_path = '' as $$
begin
 perform public.check_development_invitation(p_token);
 return query select * from public.get_invitation_player_choices(p_token);
end; $$;
create function public.accept_development_player_invitation(p_token text) returns uuid
language plpgsql security definer set search_path = '' as $$
begin
 perform public.check_development_invitation(p_token);
 return public.accept_player_account_invitation(p_token);
end; $$;
create function public.reconcile_development_player_invitation(p_token text,p_permanent_player_id uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
begin
 perform public.check_development_invitation(p_token);
 return public.reconcile_invited_player(p_token,p_permanent_player_id);
end; $$;
revoke all on function public.get_development_invitation_choices(text),public.accept_development_player_invitation(text),public.reconcile_development_player_invitation(text,uuid) from public,anon,authenticated;
grant execute on function public.get_development_invitation_choices(text),public.accept_development_player_invitation(text),public.reconcile_development_player_invitation(text,uuid) to authenticated;
notify pgrst,'reload schema';
commit;
