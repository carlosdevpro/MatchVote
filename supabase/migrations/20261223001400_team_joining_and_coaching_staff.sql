begin;

create or replace function public.generate_team_joining_code()
returns text
language plpgsql
set search_path = ''
as $$
declare
  v_characters constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  v_code text := '';
  v_bytes bytea;
  v_index integer;
begin
  v_bytes := extensions.gen_random_bytes(8);
  for v_index in 0..7 loop
    v_code := v_code || substr(
      v_characters,
      (get_byte(v_bytes, v_index) % 32) + 1,
      1
    );
  end loop;
  return v_code;
end;
$$;

alter table public.teams
alter column joining_code
set default public.generate_team_joining_code();

update public.teams
set joining_code = public.generate_team_joining_code()
where joining_code !~ '^[A-HJ-NP-Z2-9]{8}$';

alter table public.teams
add constraint teams_joining_code_format_check
check (joining_code ~ '^[A-HJ-NP-Z2-9]{8}$');

create or replace function public.request_team_staff_membership(
  p_joining_code text,
  p_requested_role text default 'assistant_manager'
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid;
  v_team_id uuid;
  v_request_id uuid;
  v_code text;
begin
  v_user_id := auth.uid();

  if v_user_id is null then
    raise exception 'You must be signed in.';
  end if;

  if not exists (
    select 1 from public.profiles where id = v_user_id
  ) then
    raise exception 'Account profile not found.';
  end if;

  v_code := upper(trim(p_joining_code));

  if v_code is null
    or v_code !~ '^[A-HJ-NP-Z2-9]{8}$'
  then
    raise exception 'Please enter a valid eight-character joining code.';
  end if;

  if p_requested_role is null
    or p_requested_role not in ('manager', 'assistant_manager')
  then
    raise exception 'Please select a valid coaching role.';
  end if;

  select id into v_team_id
  from public.teams
  where joining_code = v_code
    and status = 'active';

  if v_team_id is null then
    raise exception 'Team not found. Please check your joining code.';
  end if;

  if exists (
    select 1 from public.team_staff
    where team_id = v_team_id
      and user_id = v_user_id
      and status = 'active'
  ) then
    raise exception 'You are already a member of this coaching team.';
  end if;

  if exists (
    select 1 from public.team_staff_requests
    where team_id = v_team_id
      and requested_by = v_user_id
      and status = 'pending'
  ) then
    raise exception 'You already have a pending request for this team.';
  end if;

  insert into public.team_staff_requests (
    team_id, requested_by, requested_role, status
  )
  values (
    v_team_id, v_user_id, p_requested_role, 'pending'
  )
  returning id into v_request_id;

  return v_request_id;
end;
$$;

create or replace function public.is_active_team_manager(
  p_team_id uuid
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.team_staff
    where team_id = p_team_id
      and user_id = auth.uid()
      and role = 'manager'
      and status = 'active'
  );
$$;

create or replace function public.get_team_coaching_staff(
  p_team_id uuid
)
returns table (
  staff_id uuid,
  user_id uuid,
  first_name text,
  last_name text,
  role text,
  status text
)
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_active_team_staff(p_team_id) then
    raise exception 'You do not have permission to view coaching staff.';
  end if;

  return query
  select ts.id, ts.user_id, p.first_name,
         p.last_name, ts.role, ts.status
  from public.team_staff ts
  join public.profiles p on p.id = ts.user_id
  where ts.team_id = p_team_id
    and ts.status = 'active'
  order by
    case when ts.role = 'manager' then 0 else 1 end,
    p.first_name, p.last_name;
end;
$$;

create or replace function public.get_team_staff_requests(
  p_team_id uuid
)
returns table (
  request_id uuid,
  requested_by uuid,
  first_name text,
  last_name text,
  requested_role text,
  created_at timestamptz
)
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_active_team_manager(p_team_id) then
    raise exception 'Only a manager can review joining requests.';
  end if;

  return query
  select r.id, r.requested_by, p.first_name,
         p.last_name, r.requested_role, r.created_at
  from public.team_staff_requests r
  join public.profiles p on p.id = r.requested_by
  where r.team_id = p_team_id
    and r.status = 'pending'
  order by r.created_at;
end;
$$;

create or replace function public.review_team_staff_request(
  p_request_id uuid,
  p_approve boolean
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_request public.team_staff_requests%rowtype;
  v_team_id uuid;
begin
  if auth.uid() is null then
    raise exception 'You must be signed in.';
  end if;

  if p_approve is null then
    raise exception 'Please select approve or decline.';
  end if;

  select team_id into v_team_id
  from public.team_staff_requests
  where id = p_request_id;

  if v_team_id is null then
    raise exception 'Joining request not found.';
  end if;

  perform 1 from public.teams
  where id = v_team_id and status = 'active'
  for update;

  if not found then
    raise exception 'This team is unavailable.';
  end if;

  if not public.is_active_team_manager(v_team_id) then
    raise exception 'Only a manager can review joining requests.';
  end if;

  select * into v_request
  from public.team_staff_requests
  where id = p_request_id and status = 'pending'
  for update;

  if not found then
    raise exception 'This request has already been reviewed.';
  end if;

  if p_approve then
    if exists (
      select 1 from public.team_staff
      where team_id = v_request.team_id
        and user_id = v_request.requested_by
        and status = 'active'
    ) then
      raise exception 'This account is already a member of the coaching team.';
    end if;

    insert into public.team_staff (
      team_id, user_id, role, status
    )
    values (
      v_request.team_id,
      v_request.requested_by,
      v_request.requested_role,
      'active'
    )
    on conflict (team_id, user_id)
    do update set
      role = excluded.role,
      status = 'active';
  end if;

  update public.team_staff_requests
  set status = case
        when p_approve then 'approved'
        else 'rejected'
      end,
      reviewed_by = auth.uid(),
      reviewed_at = now()
  where id = p_request_id;
end;
$$;

create or replace function public.remove_team_staff_member(
  p_staff_id uuid
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_staff public.team_staff%rowtype;
  v_team_id uuid;
begin
  if auth.uid() is null then
    raise exception 'You must be signed in.';
  end if;

  select team_id into v_team_id
  from public.team_staff
  where id = p_staff_id;

  if v_team_id is null then
    raise exception 'Coaching staff member not found.';
  end if;

  perform 1 from public.teams
  where id = v_team_id and status = 'active'
  for update;

  if not found then
    raise exception 'This team is unavailable.';
  end if;

  if not public.is_active_team_manager(v_team_id) then
    raise exception 'Only a manager can remove coaching staff.';
  end if;

  select * into v_staff
  from public.team_staff
  where id = p_staff_id and status = 'active'
  for update;

  if not found then
    raise exception 'This staff member is no longer active.';
  end if;

  if v_staff.user_id = auth.uid() then
    raise exception 'You cannot remove yourself.';
  end if;

  if v_staff.role = 'manager' then
    raise exception 'Manager removal requires the team ownership transfer process.';
  end if;

  update public.team_staff
  set status = 'revoked'
  where id = p_staff_id;
end;
$$;

create or replace function public.get_my_team_staff_requests()
returns table (
  request_id uuid,
  team_name text,
  age_group text,
  season text,
  requested_role text,
  status text,
  created_at timestamptz,
  reviewed_at timestamptz
)
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'You must be signed in.';
  end if;

  return query
  select r.id, t.name, t.age_group, t.season,
         r.requested_role, r.status,
         r.created_at, r.reviewed_at
  from public.team_staff_requests r
  join public.teams t on t.id = r.team_id
  where r.requested_by = auth.uid()
  order by r.created_at desc;
end;
$$;

revoke all on function
  public.generate_team_joining_code()
from public, anon, authenticated;

revoke all on function
  public.request_team_staff_membership(text, text),
  public.is_active_team_manager(uuid),
  public.get_team_coaching_staff(uuid),
  public.get_team_staff_requests(uuid),
  public.review_team_staff_request(uuid, boolean),
  public.remove_team_staff_member(uuid),
  public.get_my_team_staff_requests()
from public, anon, authenticated;

grant execute on function
  public.request_team_staff_membership(text, text),
  public.is_active_team_manager(uuid),
  public.get_team_coaching_staff(uuid),
  public.get_team_staff_requests(uuid),
  public.review_team_staff_request(uuid, boolean),
  public.remove_team_staff_member(uuid),
  public.get_my_team_staff_requests()
to authenticated;

commit;
