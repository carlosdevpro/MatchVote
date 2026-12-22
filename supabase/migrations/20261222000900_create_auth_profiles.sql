begin;

-- PBA: Stage 6D
-- Automatic account profile creation

create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
    given_name text;
    family_name text;
begin
    given_name := trim(
        coalesce(
            new.raw_user_meta_data ->> 'first_name',
            ''
        )
    );

    family_name := trim(
        coalesce(
            new.raw_user_meta_data ->> 'last_name',
            ''
        )
    );

    if char_length(given_name) not between 1 and 100
       or char_length(family_name) not between 1 and 100
    then
        raise exception 'Valid first and last names are required';
    end if;

    insert into public.profiles (
        id,
        first_name,
        last_name
    )
    values (
        new.id,
        given_name,
        family_name
    );

    return new;
end;
$$;

-- Prevent direct client execution

revoke all on function public.handle_new_user()
from public, anon, authenticated;

-- Automatically create a profile on registration

create trigger on_auth_user_created
after insert on auth.users
for each row
execute function public.handle_new_user();

commit;