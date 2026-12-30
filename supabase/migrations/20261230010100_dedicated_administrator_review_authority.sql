begin;

create or replace function public.has_pba_identity_review_conflict(
    p_review_id uuid,
    p_review_type text
)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
    v_user_id uuid := auth.uid();
begin
    -- Only active PBA administrators may review applications.
    if v_user_id is null
        or not public.is_pba_identity_reviewer()
    then
        return true;
    end if;

    -- Administrator review requires MFA.
    if (auth.jwt()->>'aal') is distinct from 'aal2' then
        return true;
    end if;

    -- Dedicated administrator accounts must not participate
    -- directly in team management or player ownership.
    if exists (
        select 1
        from public.team_staff
        where user_id = v_user_id
    ) then
        return true;
    end if;

    if exists (
        select 1
        from public.player_account_links
        where user_id = v_user_id
    ) then
        return true;
    end if;

    -- Validate the application and prevent direct self-review.
    if p_review_type = 'player' then

        return not exists (
            select 1
            from public.player_registration_reviews r
            join public.player_account_invitations i
                on i.id = r.invitation_id
            where r.id = p_review_id
              and r.status = 'pending'
              and i.accepted_by is not null
              and i.invited_by is not null
              and i.accepted_by <> v_user_id
              and i.invited_by <> v_user_id
        );

    elsif p_review_type = 'team' then

        return not exists (
            select 1
            from public.team_invitation_identity_reviews r
            join public.team_invitation_registration_requests a
                on a.id = r.registration_request_id
            join public.team_player_invitations i
                on i.id = a.invitation_id
            where r.id = p_review_id
              and r.status = 'pending'
              and a.withdrawn_at is null
              and a.submitted_by is not null
              and i.invited_by is not null
              and a.submitted_by <> v_user_id
              and i.invited_by <> v_user_id
        );

    end if;

    -- Unrecognised application types remain restricted.
    return true;
end;
$$;

revoke all on function
    public.has_pba_identity_review_conflict(uuid, text)
from public, anon, authenticated;

commit;
