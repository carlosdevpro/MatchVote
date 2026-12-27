begin;

-- ==========================================
-- 071: CLUB REGISTRAR ACCEPTANCE RECORDS
-- ==========================================

create table public.club_registrar_acceptances (
    id uuid primary key default gen_random_uuid(),

    nomination_id uuid not null unique
        references public.club_registrar_nominations(id)
        on delete restrict,

    user_id uuid not null
        references public.profiles(id)
        on delete restrict,

    accepted_email text not null,

    authority_declared boolean not null
        check (authority_declared = true),

    status text not null default 'pending'
        check (status in (
            'pending',
            'approved',
            'rejected',
            'withdrawn'
        )),

    accepted_at timestamptz not null default now(),

    reviewed_by uuid
        references public.profiles(id)
        on delete restrict,

    reviewed_at timestamptz,

    review_reference text,

    constraint registrar_acceptance_email_normalised
        check (
            accepted_email = lower(trim(accepted_email))
            and char_length(accepted_email)
                between 3 and 254
        ),

    constraint registrar_acceptance_review_consistency
        check (
            (
                status in ('pending', 'withdrawn')
                and reviewed_by is null
                and reviewed_at is null
                and review_reference is null
            )
            or
            (
                status in ('approved', 'rejected')
                and reviewed_by is not null
                and reviewed_by <> user_id
                and reviewed_at is not null
                and review_reference is not null
                and char_length(trim(review_reference))
                    between 1 and 200
            )
        )
);

create index club_registrar_acceptance_user_status
on public.club_registrar_acceptances(user_id, status);


-- ==========================================
-- PBA CLUB AUTHORISATION OFFICERS
-- ==========================================

create table public.club_authorisation_officers (
    user_id uuid primary key
        references public.profiles(id)
        on delete restrict,

    status text not null default 'active'
        check (status in ('active', 'revoked')),

    created_at timestamptz not null default now(),

    revoked_at timestamptz,

    constraint club_authorisation_officer_status
        check (
            (
                status = 'active'
                and revoked_at is null
            )
            or
            (
                status = 'revoked'
                and revoked_at is not null
            )
        )
);


-- ==========================================
-- SECURITY
-- ==========================================

alter table public.club_registrar_acceptances
    enable row level security;

alter table public.club_authorisation_officers
    enable row level security;

revoke all on table public.club_registrar_acceptances
    from public, anon, authenticated;

revoke all on table public.club_authorisation_officers
    from public, anon, authenticated;

commit;
