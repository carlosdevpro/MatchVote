begin;

create function public.protect_pba_reviewer_associations()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
    raise exception
        'Historical reviewer account associations must be preserved.';

    return null;
end;
$$;

create trigger protect_pba_reviewer_association_history
before update or delete or truncate
on public.pba_reviewer_account_associations
for each statement
execute function public.protect_pba_reviewer_associations();

revoke all on function
    public.protect_pba_reviewer_associations()
from public, anon, authenticated;

commit;
