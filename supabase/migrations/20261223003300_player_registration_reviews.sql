begin;

create table public.player_registration_reviews (
    id uuid primary key default gen_random_uuid(),

    invitation_id uuid not null unique
        references public.player_account_invitations(id)
        on delete restrict,

    status text not null default 'pending',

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

    constraint registration_review_status_check
    check (
        status in (
            'pending',
            'approved',
            'rejected'
        )
    ),

    constraint registration_review_completion_check
    check (
        status = 'pending'
        or (
            reviewed_by is not null
            and reviewed_at is not null
        )
    ),

    constraint registration_review_approval_check
    check (
        status <> 'approved'
        or (
            identity_verified
            and relationship_verified
            and duplicate_check_completed
            and consent_verified
            and nullif(trim(review_reference), '') is not null
        )
    )
);

alter table public.player_registration_reviews
enable row level security;

revoke all on public.player_registration_reviews
from public, anon, authenticated;

-- Generate a review whenever an invitation
-- is successfully accepted.

create or replace function
public.create_player_registration_review()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin

    if new.status = 'accepted'
       and old.status is distinct from 'accepted'
    then

        insert into public.player_registration_reviews (
            invitation_id
        )
        values (
            new.id
        )
        on conflict (invitation_id) do nothing;

    end if;

    return new;

end;
$$;

revoke all on function
    public.create_player_registration_review()
from public, anon, authenticated;

create trigger player_invitation_registration_review
after update of status
on public.player_account_invitations
for each row
execute function
    public.create_player_registration_review();

-- Include any previously accepted invitations.

insert into public.player_registration_reviews (
    invitation_id
)
select id
from public.player_account_invitations
where status = 'accepted'
on conflict (invitation_id) do nothing;

commit;