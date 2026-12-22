begin;

-- PBA: Stage 6C.1
-- User account profiles

create table public.profiles (
    id uuid primary key
        references auth.users(id) on delete cascade,

    first_name text not null
        check (char_length(trim(first_name)) between 1 and 100),

    last_name text not null
        check (char_length(trim(last_name)) between 1 and 100),

    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

-- Enable Row Level Security

alter table public.profiles
enable row level security;

-- Restrict database access

revoke all on public.profiles
from public, anon, authenticated;

grant select on public.profiles
to authenticated;

grant update (first_name, last_name)
on public.profiles to authenticated;

-- Users can only view their own profile

create policy "Users can view own profile"
on public.profiles
for select
to authenticated
using ((select auth.uid()) = id);

-- Users can only update their own profile

create policy "Users can update own profile"
on public.profiles
for update
to authenticated
using ((select auth.uid()) = id)
with check ((select auth.uid()) = id);

-- Automatically maintain the updated timestamp

create function public.set_profile_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
    new.updated_at = now();
    return new;
end;
$$;

create trigger profiles_updated_at
before update on public.profiles
for each row
execute function public.set_profile_updated_at();

commit;