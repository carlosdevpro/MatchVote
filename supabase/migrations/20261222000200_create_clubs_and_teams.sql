begin;

-- PBA: Stage 6C.2
-- Clubs, teams and management permissions

-- 1. CLUBS

create table public.clubs (
    id uuid primary key default gen_random_uuid(),
    name text not null
        check (char_length(trim(name)) between 1 and 150),
    badge_url text,
    primary_colour text not null default '#0065C8',
    secondary_colour text not null default '#202124',
    status text not null default 'active'
        check (status in ('active', 'archived')),
    created_by uuid references public.profiles(id)
        on delete set null,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

-- 2. TEAMS

create table public.teams (
    id uuid primary key default gen_random_uuid(),
    club_id uuid references public.clubs(id)
        on delete restrict,
    name text not null
        check (char_length(trim(name)) between 1 and 150),
    sport text not null default 'football',
    age_group text not null,
    season text not null,
    joining_code text not null unique
        default upper(encode(gen_random_bytes(8), 'hex')),
    badge_url text,
    primary_colour text not null default '#0065C8',
    secondary_colour text not null default '#202124',
    status text not null default 'active'
        check (status in ('active', 'archived')),
    created_by uuid references public.profiles(id)
        on delete set null,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

-- 3. CLUB STAFF

create table public.club_staff (
    id uuid primary key default gen_random_uuid(),
    club_id uuid not null
        references public.clubs(id) on delete restrict,
    user_id uuid not null
        references public.profiles(id) on delete cascade,
    role text not null
        check (role in ('club_admin')),
    status text not null default 'active'
        check (status in ('active', 'revoked')),
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    unique (club_id, user_id)
);

-- 4. TEAM STAFF

create table public.team_staff (
    id uuid primary key default gen_random_uuid(),
    team_id uuid not null
        references public.teams(id) on delete restrict,
    user_id uuid not null
        references public.profiles(id) on delete cascade,
    role text not null
        check (role in ('manager', 'assistant_manager')),
    status text not null default 'active'
        check (status in ('active', 'revoked')),
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    unique (team_id, user_id)
);

-- 5. DATABASE INDEXES

create index teams_club_id_idx
on public.teams(club_id);

create index club_staff_user_id_idx
on public.club_staff(user_id);

create index team_staff_user_id_idx
on public.team_staff(user_id);

-- 6. ENABLE ROW LEVEL SECURITY

alter table public.clubs
enable row level security;

alter table public.teams
enable row level security;

alter table public.club_staff
enable row level security;

alter table public.team_staff
enable row level security;

-- 7. DENY DIRECT CLIENT ACCESS BY DEFAULT

revoke all on
    public.clubs,
    public.teams,
    public.club_staff,
    public.team_staff
from public, anon, authenticated;

-- 8. AUTOMATIC UPDATE TIMESTAMPS

create trigger clubs_updated_at
before update on public.clubs
for each row
execute function public.set_profile_updated_at();

create trigger teams_updated_at
before update on public.teams
for each row
execute function public.set_profile_updated_at();

create trigger club_staff_updated_at
before update on public.club_staff
for each row
execute function public.set_profile_updated_at();

create trigger team_staff_updated_at
before update on public.team_staff
for each row
execute function public.set_profile_updated_at();

commit;