begin;

create table public.invitation_verification_rate_events (
    id uuid primary key default gen_random_uuid(),

    recipient_user_id uuid not null
        references public.profiles(id)
        on delete cascade,

    event_type text not null
        check (
            event_type in (
                'code_requested',
                'verification_failed'
            )
        ),

    created_at timestamptz not null
        default clock_timestamp()
);


create index invitation_verification_rate_events_lookup_idx
on public.invitation_verification_rate_events (
    recipient_user_id,
    event_type,
    created_at desc
);


alter table public.invitation_verification_rate_events
enable row level security;

revoke all on table
    public.invitation_verification_rate_events
from public, anon, authenticated;


create function public.enforce_rolling_verification_limits()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_now timestamptz := clock_timestamp();
    v_requested bigint;
    v_failed bigint;
begin

    select count(*)
    into v_requested
    from public.invitation_verification_rate_events e
    where e.recipient_user_id = new.recipient_user_id
    and e.event_type = 'code_requested'
    and e.created_at >
        v_now - interval '60 minutes';

    select count(*)
    into v_failed
    from public.invitation_verification_rate_events e
    where e.recipient_user_id = new.recipient_user_id
    and e.event_type = 'verification_failed'
    and e.created_at >
        v_now - interval '60 minutes';

    if tg_op = 'INSERT' then

        if v_requested >= 5 or v_failed >= 5 then
            raise exception
                'Verification limit reached. Please try again later.';
        end if;

        if exists (
            select 1
            from public.invitation_verification_rate_events e
            where e.recipient_user_id =
                new.recipient_user_id
            and e.event_type = 'code_requested'
            and e.created_at >
                v_now - interval '60 seconds'
        ) then
            raise exception
                'Please wait before requesting another code.';
        end if;

        insert into public.invitation_verification_rate_events (
            recipient_user_id,
            event_type,
            created_at
        )
        values (
            new.recipient_user_id,
            'code_requested',
            v_now
        );

        return new;

    end if;

    if new.failed_attempts > old.failed_attempts then

        if v_failed >= 5 then
            raise exception
                'Verification limit reached. Please try again later.';
        end if;

        insert into public.invitation_verification_rate_events (
            recipient_user_id,
            event_type,
            created_at
        )
        values (
            new.recipient_user_id,
            'verification_failed',
            v_now
        );

        if v_failed + 1 >= 5 then
            new.invalidated_at := coalesce(
                new.invalidated_at,
                v_now
            );
        end if;

    end if;

    if old.verified_at is null
        and new.verified_at is not null
        and v_failed >= 5
    then
        raise exception
            'Verification limit reached. Please try again later.';
    end if;

    return new;
end;
$$;


-- Preserve recent verification history.

insert into public.invitation_verification_rate_events (
    recipient_user_id,
    event_type,
    created_at
)
select
    v.recipient_user_id,
    'code_requested',
    v.created_at
from public.invitation_email_verifications v
where v.created_at >
    clock_timestamp() - interval '60 minutes';


-- Conservatively preserve existing failed-attempt
-- allowances during the transition.

insert into public.invitation_verification_rate_events (
    recipient_user_id,
    event_type,
    created_at
)
select
    l.recipient_user_id,
    'verification_failed',
    clock_timestamp()
from public.invitation_verification_limits l
cross join lateral generate_series(
    1,
    l.failed_attempts
) as attempts
where l.window_started_at >
    clock_timestamp() - interval '60 minutes';


create trigger enforce_rolling_verification_requests
before insert
on public.invitation_email_verifications
for each row
execute function
    public.enforce_rolling_verification_limits();


create trigger enforce_rolling_verification_attempts
before update of failed_attempts, verified_at
on public.invitation_email_verifications
for each row
execute function
    public.enforce_rolling_verification_limits();


revoke all on function
    public.enforce_rolling_verification_limits()
from public, anon, authenticated;

notify pgrst, 'reload schema';

commit;
