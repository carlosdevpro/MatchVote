
begin;

-- ==========================================
-- 068: CLUB REGISTRAR FOUNDATION
-- ==========================================

create table public.club_registrars (
    id uuid primary key default gen_random_uuid(),

    club_id uuid not null
        references public.clubs(id)
        on delete restrict,

    user_id uuid not null
        references public.profiles(id)
        on delete restrict,

    registrar_email text not null,

    status text not null default 'pending'
        check (status in (
            'pending',
            'active',
            'revoked'
        )),

    authorised_by uuid
        references public.profiles(id),

    authorised_at timestamptz,
    revoked_at timestamptz,

    created_at timestamptz not null default now(),

    constraint club_registrar_email_normalised
        check (
            registrar_email = lower(trim(registrar_email))
            and char_length(registrar_email) between 3 and 254
            and position('@' in registrar_email) > 1
        ),

    constraint club_registrar_status_consistency
        check (
            (
                status = 'pending'
                and authorised_by is null
                and authorised_at is null
                and revoked_at is null
            )
            or
            (
                status = 'active'
                and authorised_by is not null
                and authorised_by <> user_id
                and authorised_at is not null
                and revoked_at is null
            )
            or
            (
                status = 'revoked'
                and revoked_at is not null
            )
        )
);

create unique index club_registrars_current_user
on public.club_registrars(club_id, user_id)
where status in ('pending', 'active');

create unique index club_registrars_current_email
on public.club_registrars(club_id, registrar_email)
where status in ('pending', 'active');

create index club_registrars_email_lookup
on public.club_registrars(registrar_email)
where status = 'active';


-- ==========================================
-- REGISTRAR NOMINATIONS
-- ==========================================

create table public.club_registrar_nominations (
    id uuid primary key default gen_random_uuid(),

    team_id uuid not null
        references public.teams(id)
        on delete restrict,

    club_id uuid
        references public.clubs(id)
        on delete restrict,

    nominated_by uuid not null
        references public.profiles(id)
        on delete restrict,

    proposed_club_name text not null
        check (
            char_length(trim(proposed_club_name))
            between 1 and 150
        ),

    registrar_name text not null
        check (
            char_length(trim(registrar_name))
            between 1 and 150
        ),

    registrar_email text not null,

    status text not null default 'pending'
        check (status in (
            'pending',
            'approved',
            'rejected',
            'withdrawn'
        )),

    reviewed_by uuid
        references public.profiles(id),

    reviewed_at timestamptz,

    created_at timestamptz not null default now(),

    constraint registrar_nomination_email_normalised
        check (
            registrar_email = lower(trim(registrar_email))
            and char_length(registrar_email) between 3 and 254
            and position('@' in registrar_email) > 1
        ),

    constraint registrar_nomination_review_consistency
        check (
            (
                status in ('pending', 'withdrawn')
                and reviewed_by is null
                and reviewed_at is null
            )
            or
            (
                status in ('approved', 'rejected')
                and reviewed_by is not null
                and reviewed_by <> nominated_by
                and reviewed_at is not null
            )
        ),

    constraint approved_nomination_requires_club
        check (
            status <> 'approved'
            or club_id is not null
        )
);

create unique index club_registrar_one_pending_nomination
on public.club_registrar_nominations(team_id)
where status = 'pending';

create index club_registrar_nomination_email_lookup
on public.club_registrar_nominations(registrar_email);


-- ==========================================
-- TEAM AFFILIATION REQUESTS
-- ==========================================

create table public.club_team_affiliation_requests (
    id uuid primary key default gen_random_uuid(),

    club_id uuid not null
        references public.clubs(id)
        on delete restrict,

    team_id uuid not null
        references public.teams(id)
        on delete restrict,

    requested_by uuid not null
        references public.profiles(id)
        on delete restrict,

    status text not null default 'pending'
        check (status in (
            'pending',
            'approved',
            'rejected',
            'withdrawn'
        )),

    reviewed_by uuid
        references public.profiles(id),

    reviewed_at timestamptz,

    created_at timestamptz not null default now(),

    constraint club_affiliation_review_consistency
        check (
            (
                status in ('pending', 'withdrawn')
                and reviewed_by is null
                and reviewed_at is null
            )
            or
            (
                status in ('approved', 'rejected')
                and reviewed_by is not null
                and reviewed_by <> requested_by
                and reviewed_at is not null
            )
        )
);

create unique index club_team_one_pending_affiliation
on public.club_team_affiliation_requests(team_id)
where status = 'pending';

create index club_team_affiliation_club_status
on public.club_team_affiliation_requests(club_id, status);


-- ==========================================
-- SECURITY
-- ==========================================

alter table public.club_registrars
    enable row level security;

alter table public.club_registrar_nominations
    enable row level security;

alter table public.club_team_affiliation_requests
    enable row level security;

revoke all on table public.club_registrars
    from public, anon, authenticated;

revoke all on table public.club_registrar_nominations
    from public, anon, authenticated;

revoke all on table public.club_team_affiliation_requests
    from public, anon, authenticated;

commit;
