begin;

-- Private associations between administrator
-- accounts and their ordinary PBA accounts.

create table public.pba_reviewer_account_associations (
    reviewer_user_id uuid not null
        references public.player_registration_reviewers(user_id)
        on delete restrict,
    associated_user_id uuid not null
        references auth.users(id)
        on delete restrict,
    created_at timestamptz not null default now(),

    primary key (
        reviewer_user_id,
        associated_user_id
    ),

    check (reviewer_user_id <> associated_user_id)
);

alter table public.pba_reviewer_account_associations
enable row level security;

revoke all on table
    public.pba_reviewer_account_associations
from public, anon, authenticated;

-- Central conflict-of-interest check.
-- Return true when a review cannot safely proceed.

create function public.has_pba_identity_review_conflict(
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
    v_reviewer uuid := auth.uid();
    v_accounts uuid[];
    v_player uuid;
    v_team uuid;
    v_applicant uuid;
    v_sender uuid;
    v_team_reviewer uuid;
begin
    if v_reviewer is null
       or not public.is_pba_identity_reviewer()
    then
        return true;
    end if;

    -- Require an explicitly configured account association.

    if not exists (
        select 1
        from public.pba_reviewer_account_associations a
        where a.reviewer_user_id = v_reviewer
    ) then
        return true;
    end if;

    select array_agg(a.account_id)
    into v_accounts
    from (
        select v_reviewer as account_id

        union

        select r.associated_user_id
        from public.pba_reviewer_account_associations r
        where r.reviewer_user_id = v_reviewer
    ) a;

    -- Identify the parties involved in the review.

    if p_review_type = 'team' then

        select
            r.player_id,
            a.team_id,
            a.submitted_by,
            i.invited_by,
            a.reviewed_by
        into
            v_player,
            v_team,
            v_applicant,
            v_sender,
            v_team_reviewer
        from public.team_invitation_identity_reviews r
        join public.team_invitation_registration_requests a
            on a.id = r.registration_request_id
        join public.team_player_invitations i
            on i.id = a.invitation_id
        where r.id = p_review_id
          and r.status = 'pending';

        if not found then
            return true;
        end if;

        if v_team_reviewer is null then
            return true;
        end if;

    elsif p_review_type = 'player' then

        select
            i.player_id,
            i.team_id,
            i.accepted_by,
            i.invited_by
        into
            v_player,
            v_team,
            v_applicant,
            v_sender
        from public.player_registration_reviews r
        join public.player_account_invitations i
            on i.id = r.invitation_id
        where r.id = p_review_id
          and r.status = 'pending';

        if not found then
            return true;
        end if;

    else
        return true;
    end if;

    if v_player is null
       or v_team is null
       or v_applicant is null
       or v_sender is null
    then
        return true;
    end if;

    -- Prevent reviews involving the same person.

    if v_applicant = any(v_accounts)
       or v_sender = any(v_accounts)
       or coalesce(
           v_team_reviewer = any(v_accounts),
           false
       )
    then
        return true;
    end if;

    -- Prevent reviews involving teams with which
    -- the reviewer has a staff association.
    -- Historical associations are included.

    if exists (
        select 1
        from public.team_staff s
        where s.user_id = any(v_accounts)
          and (
              s.team_id = v_team
              or exists (
                  select 1
                  from public.player_memberships m
                  where m.player_id = v_player
                    and m.team_id = s.team_id
              )
          )
    ) then
        return true;
    end if;

    -- Prevent reviews of players with whom the
    -- reviewer has an existing account relationship.

    if exists (
        select 1
        from public.player_account_links l
        where l.player_id = v_player
          and l.user_id = any(v_accounts)
    ) then
        return true;
    end if;

    return false;
end;
$$;

revoke all on function
    public.has_pba_identity_review_conflict(uuid, text)
from public, anon, authenticated;

-- Exclude conflicted applications from the review queue.

do $$
declare
    v_original text;
    v_updated text;
begin
    v_original := pg_get_functiondef(
        'public.get_pending_player_identity_reviews()'
        ::regprocedure
    );

    v_updated := replace(
        v_original,
        ') q' || chr(10) ||
        '    order by q.submitted_at, q.review_id;',
        ') q' || chr(10) ||
        '    where not public.has_pba_identity_review_conflict(
        q.review_id, q.review_type
    )' || chr(10) ||
        '    order by q.submitted_at, q.review_id;'
    );

    if v_updated = v_original then
        raise exception 'Unable to protect review queue.';
    end if;

    execute v_updated;
end;
$$;

-- Protect both underlying decision functions.
-- Perform the conflict check before changing any
-- player, account relationship or review records.

do $$
declare
    v_function record;
    v_original text;
    v_updated text;
    v_anchor text;
    v_guard text;
begin
    for v_function in
        select *
        from (values
            (
                'public.complete_player_registration_review(uuid,boolean,boolean,boolean,boolean,boolean,text)',
                'player',
                '    if not p_approve then'
            ),
            (
                'public.complete_team_invitation_identity_review(uuid,boolean,boolean,boolean,boolean,boolean,text)',
                'team',
                '    v_now := clock_timestamp();'
            )
        ) as f(signature, review_type, anchor)
    loop
        v_original := pg_get_functiondef(
            v_function.signature::regprocedure
        );

        v_anchor := v_function.anchor;

        if (
            length(v_original) -
            length(replace(v_original, v_anchor, ''))
        ) <> length(v_anchor) then
            raise exception
                'Unexpected decision function structure: %',
                v_function.signature;
        end if;

        v_guard := format(
            E'    if public.has_pba_identity_review_conflict(p_review_id, %L) then\n        raise exception ''An independent reviewer without a conflict of interest is required.'';\n    end if;\n\n',
            v_function.review_type
        );

        v_updated := replace(
            v_original,
            v_anchor,
            v_guard || v_anchor
        );

        execute v_updated;
    end loop;
end;
$$;

-- Keep operational review access disabled
-- until account configuration and testing are complete.

revoke execute on function
    public.get_pending_player_identity_reviews()
from public, anon, authenticated;

revoke execute on function
    public.submit_independent_player_identity_review(
        uuid,text,boolean,boolean,boolean,
        boolean,boolean,text
    )
from public, anon, authenticated;

commit;
