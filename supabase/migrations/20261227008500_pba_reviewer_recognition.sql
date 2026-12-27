begin;

create function public.is_pba_identity_reviewer()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
    select exists (
        select 1
        from public.player_registration_reviewers r
        where r.user_id = auth.uid()
          and r.status = 'active'
    );
$$;

revoke all on function
    public.is_pba_identity_reviewer()
from public, anon, authenticated;

grant execute on function
    public.is_pba_identity_reviewer()
to authenticated;

commit;
