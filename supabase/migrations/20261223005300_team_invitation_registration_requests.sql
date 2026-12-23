begin;

create table public.team_invitation_registration_requests (
    id uuid primary key default gen_random_uuid(),

    invitation_id uuid not null unique
        references public.team_player_invitations(id)
        on delete restrict,

    team_id uuid not null
        references public.teams(id)
        on delete restrict,

    season text not null
        check (char_length(trim(season)) > 0),

    submitted_by uuid not null
        references public.profiles(id)
        on delete restrict,

    relationship text not null
        check (relationship in ('self','parent','guardian')),

    registration_type text not null
        check (registration_type in ('new','existing')),

    existing_player_id uuid
        references public.player_identities(id)
        on delete restrict,

    first_name text,

    last_name text,

    date_of_birth date,

    status text not null default 'pending'
        check (
            status in (
                'pending',
                'approved',
                'rejected',
                'withdrawn'
            )
        ),

    reviewed_by uuid
        references public.profiles(id)
        on delete restrict,

    reviewed_at timestamptz,

    withdrawn_at timestamptz,

    created_at timestamptz not null default now(),

    updated_at timestamptz not null default now(),

    constraint valid_registration_details
        check (
            (
                registration_type = 'new'
                and existing_player_id is null
                and first_name is not null
                and last_name is not null
                and date_of_birth is not null
                and char_length(trim(first_name))
                    between 1 and 100
                and char_length(trim(last_name))
                    between 1 and 100
                and date_of_birth <= current_date
            )
            or
            (
                registration_type = 'existing'
                and existing_player_id is not null
                and first_name is null
                and last_name is null
                and date_of_birth is null
            )
        ),

    constraint valid_registration_review
        check (
            (
                status in ('approved','rejected')
                and reviewed_by is not null
                and reviewed_at is not null
                and withdrawn_at is null
            )
            or
            (
                status = 'pending'
                and reviewed_by is null
                and reviewed_at is null
                and withdrawn_at is null
            )
            or
            (
                status = 'withdrawn'
                and withdrawn_at is not null
                and reviewed_by is null
                and reviewed_at is null
            )
        ),

    constraint independent_registration_review
        check (
            reviewed_by is null
            or reviewed_by <> submitted_by
        )
);

create index team_invitation_registration_team_status
on public.team_invitation_registration_requests (
    team_id,
    season,
    status,
    created_at
);

create index team_invitation_registration_recipient
on public.team_invitation_registration_requests (
    submitted_by,
    status
);

create unique index team_invitation_existing_player_pending
on public.team_invitation_registration_requests (
    team_id,
    season,
    existing_player_id
)
where status = 'pending'
and existing_player_id is not null;

alter table public.team_invitation_registration_requests
enable row level security;

revoke all on public.team_invitation_registration_requests
from public, anon, authenticated;

notify pgrst, 'reload schema';

commit;
