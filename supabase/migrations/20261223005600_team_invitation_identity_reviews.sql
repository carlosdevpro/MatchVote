begin;

create table public.team_invitation_identity_reviews (
    id uuid primary key default gen_random_uuid(),

    registration_request_id uuid not null unique
        references public.team_invitation_registration_requests(id)
        on delete restrict,

    player_id uuid not null
        references public.player_identities(id)
        on delete restrict,

    account_link_id uuid not null unique
        references public.player_account_links(id)
        on delete restrict,

    status text not null default 'pending'
        check (status in ('pending','approved','rejected')),

    identity_verified boolean not null default false,

    relationship_verified boolean not null default false,

    duplicate_check_completed boolean not null default false,

    consent_verified boolean not null default false,

    reviewed_by uuid
        references public.profiles(id)
        on delete restrict,

    reviewed_at timestamptz,

    review_reference text,

    created_at timestamptz not null default now(),

    updated_at timestamptz not null default now(),

    constraint valid_team_identity_review
        check (
            (
                status = 'pending'
                and reviewed_by is null
                and reviewed_at is null
            )
            or
            (
                status in ('approved','rejected')
                and reviewed_by is not null
                and reviewed_at is not null
                and review_reference is not null
                and char_length(trim(review_reference))
                    between 1 and 200
            )
        ),

    constraint complete_team_identity_verification
        check (
            status <> 'approved'
            or (
                identity_verified
                and relationship_verified
                and duplicate_check_completed
                and consent_verified
            )
        )
);

create index team_invitation_identity_review_status
on public.team_invitation_identity_reviews (
    status,
    created_at
);

create index team_invitation_identity_review_player
on public.team_invitation_identity_reviews (
    player_id
);

alter table public.team_invitation_identity_reviews
enable row level security;

revoke all on public.team_invitation_identity_reviews
from public, anon, authenticated;


create function public.create_team_invitation_identity_review()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_player_id uuid;
    v_account_link_id uuid;
begin
    if new.status <> 'approved'
        or old.status = 'approved'
        or new.registration_type <> 'new'
    then
        return new;
    end if;

    select m.player_id
    into v_player_id
    from public.player_memberships m
    join public.player_identities p
        on p.id = m.player_id
    where m.id = new.approved_membership_id
    and m.team_id = new.team_id
    and m.season = new.season
    and m.status = 'active'
    and p.status = 'active'
    and p.registration_status in (
        'pending',
        'review_required'
    )
    and p.registration_number is null;

    if not found then
        raise exception 'Provisional player unavailable for verification.';
    end if;

    select l.id
    into v_account_link_id
    from public.player_account_links l
    where l.player_id = v_player_id
    and l.user_id = new.submitted_by
    and l.relationship = new.relationship
    and l.status = 'pending';

    if not found then
        raise exception 'Pending player relationship unavailable.';
    end if;

    insert into public.team_invitation_identity_reviews (
        registration_request_id,
        player_id,
        account_link_id
    )
    values (
        new.id,
        v_player_id,
        v_account_link_id
    );

    return new;
end;
$$;

revoke all on function
    public.create_team_invitation_identity_review()
from public, anon, authenticated;


create trigger team_invitation_registration_identity_review
after update of status
on public.team_invitation_registration_requests
for each row
execute function
    public.create_team_invitation_identity_review();

notify pgrst, 'reload schema';

commit;
