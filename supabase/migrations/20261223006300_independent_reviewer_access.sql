begin;

create function public.get_pending_player_identity_reviews()
returns table(
    review_id uuid,
    review_type text,
    player_id uuid,
    first_name text,
    last_name text,
    date_of_birth date,
    registration_status text,
    relationship text,
    applicant_name text,
    team_name text,
    submitted_at timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
    v_user uuid := auth.uid();
begin
    if v_user is null then
        raise exception 'Reviewer authority required.';
    end if;

    perform 1
    from public.player_registration_reviewers r
    where r.user_id = v_user
    and r.status = 'active';

    if not found then
        raise exception 'Reviewer authority required.';
    end if;

    return query
    select
        q.review_id,
        q.review_type,
        q.player_id,
        q.first_name,
        q.last_name,
        q.date_of_birth,
        q.registration_status,
        q.relationship,
        q.applicant_name,
        q.team_name,
        q.submitted_at
    from (
        select
            r.id as review_id,
            'team'::text as review_type,
            p.id as player_id,
            p.first_name,
            p.last_name,
            p.date_of_birth,
            p.registration_status,
            a.relationship,
            concat_ws(' ', u.first_name, u.last_name)
                as applicant_name,
            t.name as team_name,
            r.created_at as submitted_at
        from public.team_invitation_identity_reviews r
        join public.team_invitation_registration_requests a
            on a.id = r.registration_request_id
            and a.status = 'approved'
            and a.registration_type = 'new'
        join public.team_player_invitations i
            on i.id = a.invitation_id
            and i.status = 'accepted'
        join public.player_identities p
            on p.id = r.player_id
            and p.status = 'active'
        join public.player_memberships m
            on m.id = a.approved_membership_id
            and m.player_id = p.id
            and m.team_id = a.team_id
            and m.season = a.season
            and m.status = 'active'
        join public.player_account_links l
            on l.id = r.account_link_id
            and l.player_id = p.id
            and l.user_id = a.submitted_by
            and l.relationship = a.relationship
            and l.status = 'pending'
        join public.teams t
            on t.id = a.team_id
            and t.season = a.season
            and t.status = 'active'
        join public.profiles u
            on u.id = a.submitted_by
        where r.status = 'pending'
        and a.submitted_by <> v_user
        and a.reviewed_by <> v_user
        and i.invited_by <> v_user

        union all

        select
            r.id as review_id,
            'player'::text as review_type,
            p.id as player_id,
            p.first_name,
            p.last_name,
            p.date_of_birth,
            p.registration_status,
            i.relationship,
            concat_ws(' ', u.first_name, u.last_name)
                as applicant_name,
            t.name as team_name,
            r.created_at as submitted_at
        from public.player_registration_reviews r
        join public.player_account_invitations i
            on i.id = r.invitation_id
            and i.status = 'accepted'
        join public.player_identities p
            on p.id = i.player_id
            and p.status = 'active'
        join public.player_memberships m
            on m.id = i.membership_id
            and m.player_id = p.id
            and m.team_id = i.team_id
            and m.season = i.membership_season
            and m.status = 'active'
        join public.player_account_links l
            on l.player_id = p.id
            and l.user_id = i.accepted_by
            and l.relationship = i.relationship
            and l.status = 'pending'
        join public.teams t
            on t.id = i.team_id
            and t.season = i.membership_season
            and t.status = 'active'
        join public.profiles u
            on u.id = i.accepted_by
        where r.status = 'pending'
        and i.relationship in ('self','parent','guardian')
        and i.invited_by <> v_user
        and i.accepted_by <> v_user
    ) q
    order by q.submitted_at, q.review_id;
end;
$$;


create function public.submit_independent_player_identity_review(
    p_review_id uuid,
    p_review_type text,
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
begin
    if v_user is null
        or p_review_id is null
        or p_review_type is null
        or p_review_type not in ('team','player')
        or p_approve is null
        or p_identity_verified is null
        or p_relationship_verified is null
        or p_duplicate_check_completed is null
        or p_consent_verified is null
        or p_review_reference is null
        or char_length(trim(p_review_reference))
            not between 1 and 200
    then
        raise exception 'Valid review details required.';
    end if;

    perform 1
    from public.player_registration_reviewers
    where user_id = v_user
    and status = 'active'
    for share;

    if not found then
        raise exception 'Reviewer authority required.';
    end if;

    if p_approve and not (
        p_identity_verified
        and p_relationship_verified
        and p_duplicate_check_completed
        and p_consent_verified
    ) then
        raise exception 'All verification requirements must be completed.';
    end if;

    if p_review_type = 'team' then

        perform public.complete_team_invitation_identity_review(
            p_review_id,
            p_approve,
            p_identity_verified,
            p_relationship_verified,
            p_duplicate_check_completed,
            p_consent_verified,
            trim(p_review_reference)
        );

    else

        perform public.complete_player_registration_review(
            p_review_id,
            p_approve,
            p_identity_verified,
            p_relationship_verified,
            p_duplicate_check_completed,
            p_consent_verified,
            trim(p_review_reference)
        );

    end if;
end;
$$;


revoke all on function
    public.get_pending_player_identity_reviews()
from public, anon, authenticated;

revoke all on function
    public.submit_independent_player_identity_review(
        uuid, text, boolean, boolean,
        boolean, boolean, boolean, text
    )
from public, anon, authenticated;


grant execute on function
    public.get_pending_player_identity_reviews()
to authenticated;

grant execute on function
    public.submit_independent_player_identity_review(
        uuid, text, boolean, boolean,
        boolean, boolean, boolean, text
    )
to authenticated;

notify pgrst, 'reload schema';

commit;
