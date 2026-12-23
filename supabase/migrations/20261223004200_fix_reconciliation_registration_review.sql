begin;

create or replace function public.create_player_registration_review()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
begin

    if new.status = 'accepted'
       and old.status is distinct from 'accepted'
    then

        if not exists (
            select 1
            from public.player_identity_reconciliations r
            where r.invitation_id = new.id
              and r.provisional_player_id = new.player_id
              and r.reconciled_by = new.accepted_by
        ) then

            insert into public.player_registration_reviews (
                invitation_id
            )
            values (
                new.id
            )
            on conflict (invitation_id) do nothing;

        end if;

    end if;

    return new;

end;
$function$;

revoke all on function
    public.create_player_registration_review()
from public, anon, authenticated;

commit;
