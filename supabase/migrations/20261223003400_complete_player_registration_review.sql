begin;

-- ==========================================
-- 1. AUTHORISED PBA REGISTRATION REVIEWERS
-- ==========================================

create table public.player_registration_reviewers (
    user_id uuid primary key
        references public.profiles(id)
        on delete restrict,

    status text not null default 'active'
        check (status in ('active', 'revoked')),

    created_at timestamptz not null default now(),

    revoked_at timestamptz,

    check (
        status <> 'revoked'
        or revoked_at is not null
    )
);

alter table public.player_registration_reviewers
enable row level security;

revoke all on public.player_registration_reviewers
from public, anon, authenticated;

-- ==========================================
-- 2. REGISTRATION REVIEW FUNCTION
-- ==========================================

create or replace function
public.complete_player_registration_review(
    p_review_id uuid,
    p_approve boolean,
    p_identity_verified boolean,
    p_relationship_verified boolean,
    p_duplicate_check_completed boolean,
    p_consent_verified boolean,
    p_review_reference text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_user_id uuid := auth.uid();
    v_review public.player_registration_reviews%rowtype;
    v_invitation public.player_account_invitations%rowtype;
    v_player public.player_identities%rowtype;
    v_link public.player_account_links%rowtype;
    v_registration_number text;
    v_reference text := nullif(trim(p_review_reference), '');
begin

    -- Require an authorised reviewer.

    if v_user_id is null then
        raise exception 'You must be signed in.';
    end if;

    perform 1
    from public.player_registration_reviewers
    where user_id = v_user_id
      and status = 'active'
    for update;

    if not found then
        raise exception 'Registration review permission required.';
    end if;

    if p_approve is null
       or v_reference is null
       or char_length(v_reference) > 200
    then
        raise exception 'A valid review decision and reference are required.';
    end if;

    -- Locate the pending review.

    select *
    into v_review
    from public.player_registration_reviews
    where id = p_review_id
      and status = 'pending';

    if not found then
        raise exception 'This review is unavailable.';
    end if;

    select *
    into v_invitation
    from public.player_account_invitations
    where id = v_review.invitation_id
      and status = 'accepted';

    if not found then
        raise exception 'The accepted invitation is unavailable.';
    end if;

    -- Prevent reviewers approving their own claims
    -- or invitations they originally issued.

    if v_user_id = v_invitation.accepted_by
       or v_user_id = v_invitation.invited_by
    then
        raise exception 'An independent reviewer is required.';
    end if;

    -- Lock the player identity.

    select *
    into v_player
    from public.player_identities
    where id = v_invitation.player_id
      and status = 'active'
    for update;

    if not found then
        raise exception 'This player is unavailable.';
    end if;

    -- Lock and recheck the invitation.

    select *
    into v_invitation
    from public.player_account_invitations
    where id = v_review.invitation_id
      and status = 'accepted'
    for update;

    if not found then
        raise exception 'This invitation is unavailable.';
    end if;

    -- Lock and recheck the review.

    select *
    into v_review
    from public.player_registration_reviews
    where id = p_review_id
      and status = 'pending'
    for update;

    if not found then
        raise exception 'This review has already been completed.';
    end if;

    -- Locate the pending account relationship.

    select *
    into v_link
    from public.player_account_links
    where player_id = v_player.id
      and user_id = v_invitation.accepted_by
      and relationship = v_invitation.relationship
      and status = 'pending'
    for update;

    if not found then
        raise exception 'The pending account relationship is unavailable.';
    end if;

    -- ======================================
    -- 3. REJECTED REGISTRATION
    -- ======================================

    if not p_approve then

        update public.player_account_links
        set status = 'revoked',
            revoked_at = now(),
            updated_at = now()
        where id = v_link.id;

        update public.player_registration_reviews
        set status = 'rejected',
            identity_verified =
                coalesce(p_identity_verified, false),
            relationship_verified =
                coalesce(p_relationship_verified, false),
            duplicate_check_completed =
                coalesce(p_duplicate_check_completed, false),
            consent_verified =
                coalesce(p_consent_verified, false),
            reviewed_by = v_user_id,
            reviewed_at = now(),
            review_reference = v_reference,
            updated_at = now()
        where id = p_review_id;

        return;

    end if;

    -- ======================================
    -- 4. REQUIRED VERIFICATION
    -- ======================================

    if p_identity_verified is distinct from true
       or p_relationship_verified is distinct from true
       or p_duplicate_check_completed is distinct from true
       or p_consent_verified is distinct from true
    then
        raise exception 'All verification requirements must be completed.';
    end if;

    -- Require the recipient's verified email
    -- to remain consistent with the invitation.

    if not exists (
        select 1
        from auth.users u
        where u.id = v_invitation.accepted_by
          and u.email_confirmed_at is not null
          and lower(trim(u.email)) =
              v_invitation.invited_email
    ) then
        raise exception 'Recipient email verification is unavailable.';
    end if;

    -- Independent player accounts require adulthood.

    if v_link.relationship = 'self'
       and v_player.date_of_birth >
           (current_date - interval '18 years')::date
    then
        raise exception 'Independent registration is unavailable.';
    end if;

    -- Junior account activation remains disabled
    -- until age and consent rules are finalised.

    if v_link.relationship = 'junior' then
        raise exception 'Junior account activation is not yet available.';
    end if;

    -- Potential duplicate identities must be
    -- resolved before permanent registration.

    if v_player.registration_status = 'review_required' then
        raise exception 'Duplicate identity resolution is required.';
    end if;

    -- ======================================
    -- 5. PERMANENT REGISTRATION NUMBER
    -- ======================================

    if v_player.registration_status <> 'verified' then

        -- Serialise permanent number allocation.

        perform pg_catalog.pg_advisory_xact_lock(
            618230031::bigint
        );

        -- Recheck for matching player identities.

        if exists (
            select 1
            from public.player_identities pi
            where pi.id <> v_player.id
              and lower(trim(pi.first_name)) =
                  lower(trim(v_player.first_name))
              and lower(trim(pi.last_name)) =
                  lower(trim(v_player.last_name))
              and pi.date_of_birth =
                  v_player.date_of_birth
        ) then
            raise exception 'Duplicate identity resolution is required.';
        end if;

        v_registration_number :=
            v_player.registration_number;

        if v_registration_number is null then

            for attempt in 1..20 loop

                v_registration_number :=
                    public.generate_player_registration_number();

                exit when not exists (
                    select 1
                    from public.player_identities
                    where registration_number =
                          v_registration_number
                );

                v_registration_number := null;

            end loop;

        end if;

        if v_registration_number is null then
            raise exception 'Unable to allocate a registration number.';
        end if;

        update public.player_identities
        set registration_number = v_registration_number,
            registration_status = 'verified',
            registration_verified_at = now(),
            updated_at = now()
        where id = v_player.id;

    end if;

    -- ======================================
    -- 6. ACTIVATE ACCOUNT RELATIONSHIP
    -- ======================================

    update public.player_account_links
    set status = 'active',
        approved_by = v_user_id,
        approved_at = now(),
        updated_at = now()
    where id = v_link.id;

    -- ======================================
    -- 7. COMPLETE THE REVIEW RECORD
    -- ======================================

    update public.player_registration_reviews
    set status = 'approved',
        identity_verified = true,
        relationship_verified = true,
        duplicate_check_completed = true,
        consent_verified = true,
        reviewed_by = v_user_id,
        reviewed_at = now(),
        review_reference = v_reference,
        updated_at = now()
    where id = p_review_id;

end;
$$;

revoke all on function
    public.complete_player_registration_review(
        uuid,
        boolean,
        boolean,
        boolean,
        boolean,
        boolean,
        text
    )
from public, anon, authenticated;

commit;