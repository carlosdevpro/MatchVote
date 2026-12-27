begin;

alter table public.club_registrar_nominations
add column withdrawn_by uuid
references public.profiles(id) on delete restrict,
add column withdrawn_at timestamptz;

alter table public.club_registrar_acceptances
add column withdrawn_by uuid
references public.profiles(id) on delete restrict,
add column withdrawn_at timestamptz;

alter table public.club_team_affiliation_requests
add column withdrawn_by uuid
references public.profiles(id) on delete restrict,
add column withdrawn_at timestamptz;


create function public.record_club_request_withdrawal()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
begin

    -- Record the actor and time when a request is withdrawn.

    if old.status = 'pending'
       and new.status = 'withdrawn'
    then

        if auth.uid() is null then
            raise exception
                'An authenticated withdrawal actor is required.';
        end if;

        new.withdrawn_by := auth.uid();
        new.withdrawn_at := clock_timestamp();

    elsif new.withdrawn_by is distinct from old.withdrawn_by
       or new.withdrawn_at is distinct from old.withdrawn_at
    then

        raise exception
            'Withdrawal audit records cannot be modified.';

    end if;

    return new;

end;
$function$;


create trigger record_registrar_nomination_withdrawal
before update
on public.club_registrar_nominations
for each row
execute function public.record_club_request_withdrawal();


create trigger record_registrar_acceptance_withdrawal
before update
on public.club_registrar_acceptances
for each row
execute function public.record_club_request_withdrawal();


create trigger record_club_affiliation_withdrawal
before update
on public.club_team_affiliation_requests
for each row
execute function public.record_club_request_withdrawal();


revoke all on function
public.record_club_request_withdrawal()
from public, anon, authenticated;


commit;
