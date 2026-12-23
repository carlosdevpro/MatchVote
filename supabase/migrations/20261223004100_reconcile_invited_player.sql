begin;
create or replace function public.reconcile_invited_player(p_token text, p_permanent_player_id uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
 v_user_id uuid := auth.uid();
 v_email text;
 v_invitation public.player_account_invitations%rowtype;
 v_source public.player_identities%rowtype;
 v_target public.player_identities%rowtype;
 v_membership_id uuid;
 v_season text;
begin
 if v_user_id is null then raise exception 'You must be signed in.'; end if;
 select lower(trim(email)) into v_email from auth.users where id = v_user_id and email_confirmed_at is not null;
 if v_email is null or p_token is null or p_token !~ '^[0-9a-f]{64}$' or p_permanent_player_id is null then raise exception 'Invitation unavailable.'; end if;
 select * into v_invitation from public.player_account_invitations where token_hash = pg_catalog.encode(extensions.digest(p_token, 'sha256'), 'hex') and invited_email = v_email and status = 'pending' and expires_at > now() and relationship in ('self', 'parent', 'guardian');
 if not found then raise exception 'Invitation unavailable.'; end if;
 if v_invitation.player_id = p_permanent_player_id then raise exception 'Select an existing permanent player.'; end if;
 select season into v_season from public.teams where id = v_invitation.team_id and status = 'active' for update;
 if not found then raise exception 'Team unavailable.'; end if;
 perform p.id from public.player_identities p where p.id in (v_invitation.player_id, p_permanent_player_id) order by p.id for update;
 select * into v_source from public.player_identities where id = v_invitation.player_id and status = 'active' and registration_status in ('pending', 'review_required') and registration_number is null;
 if not found then raise exception 'Provisional player unavailable.'; end if;
 select * into v_target from public.player_identities where id = p_permanent_player_id and status = 'active' and registration_status = 'verified';
 if not found then raise exception 'Selected player unavailable.'; end if;
 select * into v_invitation from public.player_account_invitations where id = v_invitation.id and invited_email = v_email and status = 'pending' and expires_at > now() for update;
 if not found then raise exception 'Invitation unavailable.'; end if;
 perform 1 from public.team_staff where team_id = v_invitation.team_id and user_id = v_invitation.invited_by and status = 'active' and role in ('manager', 'assistant_manager') for update;
 if not found then raise exception 'Invitation no longer authorised.'; end if;
 perform 1 from public.player_account_links where player_id = v_target.id and user_id = v_user_id and status = 'active' and approved_at is not null and ((v_invitation.relationship = 'self' and relationship = 'self') or (v_invitation.relationship in ('parent', 'guardian') and relationship in ('parent', 'guardian'))) for update;
 if not found then raise exception 'Player account authority required.'; end if;
 if v_invitation.relationship = 'self' then
  if not public.is_authorised_independent_player(v_target.id) then raise exception 'Independent player authority required.'; end if;
 else
  if not public.is_authorised_player_guardian(v_target.id) then raise exception 'Parent or guardian authority required.'; end if;
 end if;
 if lower(trim(v_source.first_name)) <> lower(trim(v_target.first_name)) or lower(trim(v_source.last_name)) <> lower(trim(v_target.last_name)) or v_source.date_of_birth <> v_target.date_of_birth then raise exception 'Player details differ. Manual review required.'; end if;
 select id into v_membership_id from public.player_memberships where player_id = v_source.id and team_id = v_invitation.team_id and season = v_season and status = 'active' for update;
 if not found then raise exception 'Team membership unavailable.'; end if;
 if exists (select 1 from public.player_memberships where player_id = v_target.id and team_id = v_invitation.team_id and season = v_season) then raise exception 'This player already has a membership for this team and season.'; end if;
 if exists (select 1 from public.player_account_links where player_id = v_source.id) or exists (select 1 from public.player_link_requests where player_id = v_source.id) or exists (select 1 from public.player_membership_requests where player_id = v_source.id) or exists (select 1 from public.team_supporter_links where player_id = v_source.id) or exists (select 1 from public.player_memberships where player_id = v_source.id and id <> v_membership_id) then raise exception 'Associated player records require manual review.'; end if;
 if exists (select 1 from public.player_membership_requests where player_id = v_target.id and team_id = v_invitation.team_id and season = v_season and status = 'pending') then raise exception 'An outstanding team request requires review.'; end if;
 update public.player_memberships set player_id = v_target.id, updated_at = now() where id = v_membership_id;
 insert into public.player_identity_reconciliations (provisional_player_id, permanent_player_id, membership_id, invitation_id, reconciled_by) values (v_source.id, v_target.id, v_membership_id, v_invitation.id, v_user_id);
 update public.player_account_invitations set status = 'revoked', revoked_at = now(), updated_at = now() where player_id = v_source.id and id <> v_invitation.id and status = 'pending';
 update public.player_account_invitations set status = 'accepted', accepted_by = v_user_id, accepted_at = now(), updated_at = now() where id = v_invitation.id;
 update public.player_identities set status = 'archived', updated_at = now() where id = v_source.id;
 return v_membership_id;
end;
$$;
revoke all on function public.reconcile_invited_player(text, uuid) from public, anon, authenticated;
notify pgrst, 'reload schema';
commit;
