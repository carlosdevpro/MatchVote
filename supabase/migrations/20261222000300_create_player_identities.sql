begin;

-- PBA: Stage 6C.3
-- Permanent global player identities

create table public.player_identities (
    id uuid primary key default gen_random_uuid(),

    registration_number text not null unique
        default (
            'PBA-' ||
            upper(replace(gen_random_uuid()::text, '-', ''))
        ),

    first_name text not null
        check (char_length(trim(first_name)) between 1 and 100),

    last_name text not null
        check (char_length(trim(last_name)) between 1 and 100),

    date_of_birth date not null
        check (date_of_birth <= current_date),

    photo_path text,

    status text not null default 'active'
        check (status in ('active', 'archived')),

    created_by uuid
        references public.profiles(id)
        on delete set null,

    created_at timestamptz not null default now(),

    updated_at timestamptz not null default now()
);

-- Enable Row Level Security

alter table public.player_identities
enable row level security;

-- Prevent unauthorised access to personal information

revoke all on public.player_identities
from public, anon, authenticated;

-- Automatically maintain update timestamps

create trigger player_identities_updated_at
before update on public.player_identities
for each row
execute function public.set_profile_updated_at();

commit;