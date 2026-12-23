begin;
create table public.team_player_invitations (
 id uuid primary key default gen_random_uuid(),
 team_id uuid not null references public.teams(id) on delete restrict,
 season text not null,
 invited_by uuid not null references public.profiles(id) on delete restrict,
 recipient_user_id uuid not null references public.profiles(id) on delete restrict,
 invited_email text not null,
 relationship text not null check (relationship in ('self','parent','guardian')),
 token_hash text not null unique check (token_hash ~ '^[0-9a-f]{64}$'),
 status text not null default 'pending' check (status in ('pending','accepted','revoked','expired')),
 created_at timestamptz not null default now(),
 expires_at timestamptz not null default (now()+interval '7 days'),
 check (expires_at > created_at),
 check (invited_by <> recipient_user_id)
);
create unique index team_player_invitation_pending on public.team_player_invitations(team_id,season,recipient_user_id) where status='pending';
create index team_player_invitation_sender on public.team_player_invitations(invited_by,created_at);
alter table public.team_player_invitations enable row level security;
revoke all on public.team_player_invitations from public,anon,authenticated;
create function public.create_development_team_player_invitation(p_team_id uuid,p_email text,p_relationship text)
returns table(invitation_id uuid,invitation_token text,invitation_expires_at timestamptz)
language plpgsql security definer set search_path='' as $$
declare
 v_sender uuid := auth.uid();
 v_recipient uuid;
 v_email text := lower(trim(p_email));
 v_season text;
 v_token text;
 v_id uuid;
 v_expiry timestamptz := now()+interval '7 days';
begin
 if v_sender is null or p_relationship is null or p_relationship not in ('self','parent','guardian') then raise exception 'Invitation unavailable.'; end if;
 perform 1 from public.development_invitation_accounts where user_id=v_sender and can_send for update;
 if not found then raise exception 'Development invitation access unavailable.'; end if;
 select u.id into v_recipient from auth.users u join public.development_invitation_accounts a on a.user_id=u.id and a.can_receive where lower(trim(u.email))=v_email and u.email_confirmed_at is not null and u.id<>v_sender;
 if not found then raise exception 'Development recipient unavailable.'; end if;
 select season into v_season from public.teams where id=p_team_id and status='active' for update;
 if not found then raise exception 'Team unavailable.'; end if;
 perform 1 from public.team_staff where team_id=p_team_id and user_id=v_sender and role='manager' and status='active' for update;
 if not found then raise exception 'Manager authority required.'; end if;
 if (select count(*) from public.team_player_invitations where invited_by=v_sender and created_at>now()-interval '1 hour') >= 20 then raise exception 'Development invitation limit reached.'; end if;
 update public.team_player_invitations set status=case when expires_at<=now() then 'expired' else 'revoked' end where team_id=p_team_id and season=v_season and recipient_user_id=v_recipient and status='pending';
 v_token := pg_catalog.encode(extensions.gen_random_bytes(32),'hex');
 insert into public.team_player_invitations(team_id,season,invited_by,recipient_user_id,invited_email,relationship,token_hash,expires_at)
 values(p_team_id,v_season,v_sender,v_recipient,v_email,p_relationship,pg_catalog.encode(extensions.digest(v_token,'sha256'),'hex'),v_expiry) returning id into v_id;
 return query select v_id,v_token,v_expiry;
end; $$;
revoke all on function public.create_development_team_player_invitation(uuid,text,text) from public,anon,authenticated;
grant execute on function public.create_development_team_player_invitation(uuid,text,text) to authenticated;
notify pgrst,'reload schema';
commit;
