begin;

-- Revoke pending invitations when the bound membership is no longer valid.
create function public.revoke_invalid_membership_invitations() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
 update public.player_account_invitations
 set status='revoked',revoked_at=now(),updated_at=now()
 where membership_id=new.id and status='pending'
 and (new.status<>'active' or player_id<>new.player_id or team_id<>new.team_id or membership_season<>new.season);
 return new;
end; $$;
create trigger revoke_invalid_membership_invitations after update of status,player_id,team_id,season on public.player_memberships
for each row execute function public.revoke_invalid_membership_invitations();
revoke all on function public.revoke_invalid_membership_invitations() from public,anon,authenticated;

-- Recheck authority at final approval, including for privileged review calls.
create function public.check_registration_review_approval() returns trigger
language plpgsql security definer set search_path = '' as $$
declare i public.player_account_invitations%rowtype;
begin
 if new.status='approved' and old.status is distinct from 'approved' then
  select * into i from public.player_account_invitations where id=new.invitation_id and status='accepted';
  if not found or i.relationship not in ('self','parent','guardian') then raise exception 'Registration invitation unavailable.'; end if;
  perform 1 from public.teams where id=i.team_id and season=i.membership_season and status='active' for update;
  if not found then raise exception 'Registration season unavailable.'; end if;
  perform 1 from public.team_staff where team_id=i.team_id and user_id=i.invited_by and role='manager' and status='active' for update;
  if not found then raise exception 'Invitation sender no longer authorised.'; end if;
  perform 1 from public.player_memberships where id=i.membership_id and player_id=i.player_id and team_id=i.team_id and season=i.membership_season and status='active' for update;
  if not found then raise exception 'Registration membership unavailable.'; end if;
  if not exists(select 1 from public.development_invitation_accounts where user_id=i.invited_by and can_send) or not exists(select 1 from public.development_invitation_accounts where user_id=i.accepted_by and can_receive) then raise exception 'Development registration unavailable.'; end if;
 end if;
 return new;
end; $$;
create trigger check_registration_review_approval before update of status on public.player_registration_reviews
for each row execute function public.check_registration_review_approval();
revoke all on function public.check_registration_review_approval() from public,anon,authenticated;

-- Only these existing verified development accounts may participate.
insert into public.development_invitation_accounts(user_id,can_send,can_receive)
select id,id='d87b581e-17d0-4803-8428-9418fc5bab19'::uuid,id='189fb5db-4339-4c40-873d-c76140eac083'::uuid
from auth.users where email_confirmed_at is not null and id in ('d87b581e-17d0-4803-8428-9418fc5bab19','189fb5db-4339-4c40-873d-c76140eac083');
do $$ begin
 if (select count(*) from public.development_invitation_accounts)<>2 then raise exception 'Expected two development accounts.'; end if;
end; $$;
notify pgrst,'reload schema';
commit;
