begin;

create function public.get_my_pba_players()
returns table (
    player_id uuid,
    first_name text,
    last_name text,
    registration_number text,
    registration_status text,
    relationship text,
    account_link_status text
)
language plpgsql
stable
security definer
set search_path = ''
as $function$
begin

    if auth.uid() is null
       or public.is_pba_administrator_account()
    then
        raise exception 'Player account access required.';
    end if;

    return query

    select distinct on (p.id)
        p.id,
        p.first_name,
        p.last_name,
        case
            when l.status = 'active'
            then p.registration_number
            else null
        end,
        p.registration_status,
        l.relationship,
        l.status

    from public.player_account_links l

    join public.player_identities p
        on p.id = l.player_id

    where l.user_id = auth.uid()
      and l.revoked_at is null
      and l.relationship in (
          'self',
          'parent',
          'guardian'
      )
      and (
          l.status = 'active'
          or (
              l.status = 'pending'
              and (
                  exists (
                      select 1
                      from public.team_invitation_identity_reviews r
                      join public.team_invitation_registration_requests a
                          on a.id = r.registration_request_id
                      where r.player_id = p.id
                        and r.account_link_id = l.id
                        and r.status = 'pending'
                        and a.submitted_by = auth.uid()
                        and a.withdrawn_at is null
                  )
                  or exists (
                      select 1
                      from public.player_registration_reviews r
                      join public.player_account_invitations i
                          on i.id = r.invitation_id
                      where i.player_id = p.id
                        and i.accepted_by = auth.uid()
                        and i.relationship = l.relationship
                        and r.status = 'pending'
                  )
              )
          )
      )

    order by
        p.id,
        case when l.status = 'active' then 0 else 1 end,
        l.created_at desc;

end;
$function$;

revoke all on function public.get_my_pba_players()
from public, anon, authenticated;

grant execute on function public.get_my_pba_players()
to authenticated;

commit;
