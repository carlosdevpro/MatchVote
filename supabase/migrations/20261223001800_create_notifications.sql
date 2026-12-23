begin;

-- Permanent account notifications

create table public.notifications (
  id uuid primary key default gen_random_uuid(),

  recipient_user_id uuid not null
    references public.profiles(id) on delete cascade,

  team_id uuid
    references public.teams(id) on delete cascade,

  notification_type text not null,

  title text not null,

  message text not null,

  reference_id uuid,

  created_at timestamptz not null default now(),

  read_at timestamptz,

  resolved_at timestamptz
);

create index notifications_recipient_created_idx
on public.notifications (
  recipient_user_id,
  created_at desc
);

create index notifications_unread_idx
on public.notifications (recipient_user_id)
where read_at is null;

create index notifications_reference_idx
on public.notifications (
  notification_type,
  reference_id
);

-- Account-level security

alter table public.notifications
enable row level security;

revoke all on public.notifications
from public, anon, authenticated;

grant select on public.notifications
to authenticated;

create policy "Users can read their own notifications"
on public.notifications
for select
to authenticated
using (
  recipient_user_id = (select auth.uid())
);

-- Mark one notification as read

create function public.mark_notification_read(
  p_notification_id uuid
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'You must be signed in.';
  end if;

  update public.notifications
  set read_at = coalesce(read_at, now())
  where id = p_notification_id
    and recipient_user_id = auth.uid();
end;
$$;

-- Mark all account notifications as read

create function public.mark_all_notifications_read()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'You must be signed in.';
  end if;

  update public.notifications
  set read_at = now()
  where recipient_user_id = auth.uid()
    and read_at is null;
end;
$$;

-- Automatically generate coaching staff notifications

create function public.notify_team_staff_request()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_team_name text;
  v_requester_name text;
  v_role_name text;
begin
  select name into v_team_name
  from public.teams
  where id = new.team_id;

  select concat_ws(' ', first_name, last_name)
  into v_requester_name
  from public.profiles
  where id = new.requested_by;

  v_role_name := case
    when new.requested_role = 'manager'
      then 'Manager'
    else 'Assistant Manager'
  end;

  -- Notify managers when a request is submitted

  if tg_op = 'INSERT' then

    if new.status = 'pending' then

      insert into public.notifications (
        recipient_user_id,
        team_id,
        notification_type,
        title,
        message,
        reference_id
      )
      select
        ts.user_id,
        new.team_id,
        'staff_request_received',
        'New coaching staff request',
        v_requester_name ||
          ' has requested to join ' ||
          v_team_name ||
          ' as ' || v_role_name || '.',
        new.id
      from public.team_staff ts
      where ts.team_id = new.team_id
        and ts.role = 'manager'
        and ts.status = 'active';

    end if;

  -- Resolve manager tasks and notify applicant

  elsif tg_op = 'UPDATE' then

    if old.status = 'pending'
      and new.status <> 'pending'
    then

      update public.notifications
      set resolved_at = now()
      where notification_type = 'staff_request_received'
        and reference_id = new.id
        and resolved_at is null;

      if new.status in ('approved', 'rejected') then

        insert into public.notifications (
          recipient_user_id,
          team_id,
          notification_type,
          title,
          message,
          reference_id,
          resolved_at
        )
        values (
          new.requested_by,
          new.team_id,

          case
            when new.status = 'approved'
              then 'staff_request_approved'
            else 'staff_request_declined'
          end,

          case
            when new.status = 'approved'
              then 'Joining request approved'
            else 'Joining request declined'
          end,

          case
            when new.status = 'approved'
              then 'Your request to join ' ||
                v_team_name || ' as ' ||
                v_role_name || ' has been approved.'
            else 'Your request to join ' ||
                v_team_name || ' as ' ||
                v_role_name || ' has been declined.'
          end,

          new.id,
          now()
        );

      end if;

    end if;

  end if;

  return new;
end;
$$;

create trigger notify_team_staff_request_changes
after insert or update of status
on public.team_staff_requests
for each row
execute function public.notify_team_staff_request();

-- Generate notifications for existing pending requests

insert into public.notifications (
  recipient_user_id,
  team_id,
  notification_type,
  title,
  message,
  reference_id
)
select
  ts.user_id,
  r.team_id,
  'staff_request_received',
  'New coaching staff request',
  concat_ws(' ', p.first_name, p.last_name) ||
    ' has requested to join ' ||
    t.name || ' as ' ||
    case
      when r.requested_role = 'manager'
        then 'Manager'
      else 'Assistant Manager'
    end || '.',
  r.id
from public.team_staff_requests r
join public.teams t
  on t.id = r.team_id
join public.profiles p
  on p.id = r.requested_by
join public.team_staff ts
  on ts.team_id = r.team_id
where r.status = 'pending'
  and ts.role = 'manager'
  and ts.status = 'active';

-- Secure function execution

revoke all on function
  public.mark_notification_read(uuid),
  public.mark_all_notifications_read(),
  public.notify_team_staff_request()
from public, anon, authenticated;

grant execute on function
  public.mark_notification_read(uuid),
  public.mark_all_notifications_read()
to authenticated;

commit;