begin;

alter table public.club_registrar_nominations
add column expires_at timestamptz
not null default (now() + interval '7 days');

alter table public.club_registrar_acceptances
add column expires_at timestamptz
not null default (now() + interval '30 days');

alter table public.club_team_affiliation_requests
add column expires_at timestamptz
not null default (now() + interval '7 days');

update public.club_registrar_nominations
set expires_at = created_at + interval '7 days';

update public.club_registrar_acceptances
set expires_at = accepted_at + interval '30 days';

update public.club_team_affiliation_requests
set expires_at = created_at + interval '7 days';


create function public.enforce_club_request_expiry()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
begin

    if old.status = 'pending'
       and new.status = 'approved'
       and old.expires_at <= clock_timestamp()
    then

        if tg_table_name = 'club_registrar_nominations'
           and exists (
               select 1
               from public.club_registrar_acceptances a
               where a.nomination_id = old.id
                 and a.status = 'approved'
                 and a.accepted_at < old.expires_at
                 and a.expires_at > clock_timestamp()
           )
        then
            return new;
        end if;

        raise exception
            'This club request has expired.';

    end if;

    return new;

end;
$function$;


create trigger enforce_registrar_nomination_expiry
before update of status
on public.club_registrar_nominations
for each row
execute function public.enforce_club_request_expiry();


create trigger enforce_registrar_acceptance_expiry
before update of status
on public.club_registrar_acceptances
for each row
execute function public.enforce_club_request_expiry();


create trigger enforce_club_affiliation_expiry
before update of status
on public.club_team_affiliation_requests
for each row
execute function public.enforce_club_request_expiry();


create function public.enforce_registrar_acceptance_deadline()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
begin

    if not exists (
        select 1
        from public.club_registrar_nominations n
        where n.id = new.nomination_id
          and n.status = 'pending'
          and n.expires_at > clock_timestamp()
    ) then

        raise exception
            'This registrar nomination is unavailable or has expired.';

    end if;

    return new;

end;
$function$;


create trigger enforce_registrar_acceptance_deadline
before insert
on public.club_registrar_acceptances
for each row
execute function
    public.enforce_registrar_acceptance_deadline();


revoke all on function
public.enforce_club_request_expiry()
from public, anon, authenticated;

revoke all on function
public.enforce_registrar_acceptance_deadline()
from public, anon, authenticated;

commit;
