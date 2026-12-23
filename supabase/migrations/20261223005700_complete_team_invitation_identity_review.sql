begin;

create function public.complete_team_invitation_identity_review(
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
    v_user uuid := auth.uid();
    v_review public.team_invitation_identity_reviews%rowtype;
    v_request public.team_invitation_registration_requests%rowtype;
    v_player public.player_identities%rowtype;
    v_link public.player_account_links%rowtype;
    v_reference text := trim(p_review_reference);
    v_number text;
    v_alphabet text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    v_bytes bytea;
    v_now timestamptz;
    v_attempt integer;
    v_index integer;
begin
    if v_user is null
        or p_review_id is null
        or p_approve is null
        or p_identity_verified is null
        or p_relationship_verified is null
        or p_duplicate_check_completed is null
        or p_consent_verified is null
        or v_reference is null
        or char_length(v_reference) not between 1 and 200
    then
        raise exception 'Valid review details required.';
    end if;

    perform 1
    from public.player_registration_reviewers
    where user_id = v_user
    and status = 'active'
    for share;

    if not found then
        raise exception 'Independent reviewer authority required.';
    end if;

    select *
    into v_review
    from public.team_invitation_identity_reviews
    where id = p_review_id
    and status = 'pending';

    if not found then
        raise exception 'Identity review unavailable.';
    end if;

    select *
    into v_request
    from public.team_invitation_registration_requests
    where id = v_review.registration_request_id
    and status = 'approved'
    and registration_type = 'new';

    if not found then
        raise exception 'Registration request unavailable.';
    end if;

    if v_user = v_request.submitted_by
        or v_user = v_request.reviewed_by
    then
        raise exception 'Independent review required.';
    end if;

    perform 1
    from public.teams
    where id = v_request.team_id
    and season = v_request.season
    and status = 'active'
    for update;

    if not found then
        raise exception 'Team unavailable.';
    end if;

    perform 1
    from public.team_player_invitations
    where id = v_request.invitation_id
    and invited_by <> v_user
    and status = 'accepted'
    for share;

    if not found then
        raise exception 'Independent review required.';
    end if;

    select *
    into v_player
    from public.player_identities
    where id = v_review.player_id
    and status = 'active'
    for update;

    if not found then
        raise exception 'Player unavailable.';
    end if;

    perform 1
    from public.player_memberships
    where id = v_request.approved_membership_id
    and player_id = v_player.id
    and team_id = v_request.team_id
    and season = v_request.season
    and status = 'active'
    for update;

    if not found then
        raise exception 'Active membership required.';
    end if;

    select *
    into v_review
    from public.team_invitation_identity_reviews
    where id = p_review_id
    and status = 'pending'
    for update;

    if not found then
        raise exception 'Identity review unavailable.';
    end if;

    select *
    into v_link
    from public.player_account_links
    where id = v_review.account_link_id
    and player_id = v_player.id
    and user_id = v_request.submitted_by
    and relationship = v_request.relationship
    and status = 'pending'
    for update;

    if not found then
        raise exception 'Pending player relationship unavailable.';
    end if;

    v_now := clock_timestamp();

    if p_approve then

        if not (
            p_identity_verified
            and p_relationship_verified
            and p_duplicate_check_completed
            and p_consent_verified
        ) then
            raise exception 'All verification requirements must be completed.';
        end if;

        perform 1
        from auth.users u
        join public.development_invitation_accounts a
            on a.user_id = u.id
            and a.can_receive
        join public.team_player_invitations i
            on i.id = v_request.invitation_id
            and i.recipient_user_id = u.id
            and i.invited_email = lower(trim(u.email))
        where u.id = v_request.submitted_by
        and u.email_confirmed_at is not null
        for share of u, a;

        if not found then
            raise exception 'Recipient verification unavailable.';
        end if;

        if v_request.relationship = 'self'
            and v_player.date_of_birth >
                (current_date - interval '18 years')::date
        then
            raise exception 'Parent or guardian registration required.';
        end if;

        if v_player.registration_status = 'review_required' then
            raise exception 'Duplicate identity resolution required.';
        end if;

        if v_player.registration_status <> 'verified' then

            perform pg_catalog.pg_advisory_xact_lock(
                618230031::bigint
            );

            if exists (
                select 1
                from public.player_identities p
                where p.id <> v_player.id
                and lower(trim(p.first_name)) =
                    lower(trim(v_player.first_name))
                and lower(trim(p.last_name)) =
                    lower(trim(v_player.last_name))
                and p.date_of_birth = v_player.date_of_birth
            ) then
                raise exception 'Duplicate identity resolution required.';
            end if;

            for v_attempt in 1..20 loop

                v_bytes := extensions.gen_random_bytes(8);
                v_number := '';

                for v_index in 0..7 loop
                    v_number := v_number || substr(
                        v_alphabet,
                        (get_byte(v_bytes, v_index) % 32) + 1,
                        1
                    );
                end loop;

                begin

                    update public.player_identities
                    set registration_number = v_number,
                        registration_status = 'verified',
                        registration_verified_at = v_now,
                        updated_at = v_now
                    where id = v_player.id;

                    exit;

                exception
                    when unique_violation then
                        v_number := null;
                end;

            end loop;

            if v_number is null then
                raise exception 'Registration number allocation failed.';
            end if;

        end if;

        update public.player_account_links
        set status = 'active',
            approved_by = v_user,
            approved_at = v_now,
            updated_at = v_now
        where id = v_link.id;

    else

        update public.player_account_links
        set status = 'revoked',
            revoked_at = v_now,
            updated_at = v_now
        where id = v_link.id;

    end if;

    update public.team_invitation_identity_reviews
    set status = case
            when p_approve then 'approved'
            else 'rejected'
        end,
        identity_verified = p_identity_verified,
        relationship_verified = p_relationship_verified,
        duplicate_check_completed = p_duplicate_check_completed,
        consent_verified = p_consent_verified,
        reviewed_by = v_user,
        reviewed_at = v_now,
        review_reference = v_reference,
        updated_at = v_now
    where id = p_review_id;

end;
$$;

revoke all on function
    public.complete_team_invitation_identity_review(
        uuid, boolean, boolean, boolean,
        boolean, boolean, text
    )
from public, anon, authenticated;

notify pgrst, 'reload schema';

commit;
