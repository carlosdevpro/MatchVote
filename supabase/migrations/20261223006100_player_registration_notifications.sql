begin;

create function public.notify_team_invitation_registration()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_team_name text;
    v_player_name text;
    v_now timestamptz := clock_timestamp();
begin
    select t.name
    into v_team_name
    from public.teams t
    where t.id = new.team_id;

    if new.registration_type = 'existing' then

        select concat_ws(' ', p.first_name, p.last_name)
        into v_player_name
        from public.player_identities p
        where p.id = new.existing_player_id;

    else

        v_player_name := concat_ws(
            ' ', new.first_name, new.last_name
        );

    end if;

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
            select distinct
                s.user_id,
                new.team_id,
                'player_registration_request',
                'New player registration',
                v_player_name ||
                    ' has a registration request awaiting approval.',
                new.id
            from public.team_staff s
            join public.development_invitation_accounts a
                on a.user_id = s.user_id
                and a.can_send
            join public.teams t
                on t.id = s.team_id
                and t.status = 'active'
                and t.season = new.season
            where s.team_id = new.team_id
            and s.role = 'manager'
            and s.status = 'active'
            and s.user_id <> new.submitted_by;

        end if;

        return new;

    end if;

    if new.status is not distinct from old.status then
        return new;
    end if;

    if old.status = 'pending'
        and new.status in (
            'approved',
            'rejected',
            'withdrawn'
        )
    then

        update public.notifications
        set resolved_at = v_now
        where notification_type =
            'player_registration_request'
        and reference_id = new.id
        and team_id = new.team_id
        and resolved_at is null;

    end if;

    if new.status = 'approved' then

        insert into public.notifications (
            recipient_user_id,
            team_id,
            notification_type,
            title,
            message,
            reference_id
        )
        values (
            new.submitted_by,
            new.team_id,
            'player_registration_approved',
            'Team registration approved',
            case
                when new.registration_type = 'new'
                then 'Your registration with ' ||
                    v_team_name ||
                    ' has been approved. Permanent player identity verification is still pending.'
                else 'Your player registration with ' ||
                    v_team_name ||
                    ' has been approved.'
            end,
            new.id
        );

    elsif new.status = 'rejected' then

        insert into public.notifications (
            recipient_user_id,
            team_id,
            notification_type,
            title,
            message,
            reference_id
        )
        values (
            new.submitted_by,
            new.team_id,
            'player_registration_rejected',
            'Team registration declined',
            'Your registration request with ' ||
                v_team_name ||
                ' has been declined.',
            new.id
        );

    end if;

    return new;
end;
$$;


create trigger team_invitation_registration_notification
after insert or update of status
on public.team_invitation_registration_requests
for each row
execute function public.notify_team_invitation_registration();


create function public.notify_team_invitation_identity_review()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_recipient uuid;
    v_team_id uuid;
begin
    if new.status is not distinct from old.status
        or new.status not in ('approved','rejected')
    then
        return new;
    end if;

    select r.submitted_by, r.team_id
    into v_recipient, v_team_id
    from public.team_invitation_registration_requests r
    where r.id = new.registration_request_id;

    if not found then
        raise exception 'Registration request unavailable.';
    end if;

    insert into public.notifications (
        recipient_user_id,
        team_id,
        notification_type,
        title,
        message,
        reference_id
    )
    values (
        v_recipient,
        v_team_id,
        case
            when new.status = 'approved'
            then 'player_identity_verified'
            else 'player_identity_review_rejected'
        end,
        case
            when new.status = 'approved'
            then 'Permanent player identity verified'
            else 'Player identity verification declined'
        end,
        case
            when new.status = 'approved'
            then 'Your permanent player identity has been verified and your player account relationship is now active.'
            else 'Your player identity verification was not approved. Your player account relationship has not been activated.'
        end,
        new.registration_request_id
    );

    return new;
end;
$$;


create trigger team_invitation_identity_review_notification
after update of status
on public.team_invitation_identity_reviews
for each row
execute function public.notify_team_invitation_identity_review();


revoke all on function
    public.notify_team_invitation_registration()
from public, anon, authenticated;

revoke all on function
    public.notify_team_invitation_identity_review()
from public, anon, authenticated;

notify pgrst, 'reload schema';

commit;
