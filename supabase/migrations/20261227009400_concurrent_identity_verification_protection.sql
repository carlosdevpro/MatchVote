begin;

do $$
declare
    v_signature regprocedure :=
        'public.submit_independent_player_identity_review(uuid,text,boolean,boolean,boolean,boolean,boolean,text)'::regprocedure;

    v_original text;
    v_updated text;

    v_anchor text := '    perform 1
    from public.player_registration_reviewers';

    v_protection text := '    -- Require a fresh transaction snapshot for conflict checks.

    if current_setting(''transaction_isolation'') <> ''read committed'' then
        raise exception ''Identity verification requires read committed isolation.'';
    end if;

    -- Prevent concurrent changes to conflict-related records.
    -- Fail safely rather than waiting on an existing writer.

    lock table
        public.pba_reviewer_account_associations,
        public.pba_player_team_association_history,
        public.player_registration_reviewers,
        public.team_staff,
        public.player_memberships,
        public.player_account_links,
        public.player_account_invitations,
        public.team_player_invitations,
        public.team_invitation_registration_requests,
        public.player_registration_reviews,
        public.team_invitation_identity_reviews
    in share row exclusive mode nowait;

';
begin
    v_original := pg_get_functiondef(v_signature);

    if (
        length(v_original) -
        length(replace(v_original, v_anchor, ''))
    ) <> length(v_anchor) then
        raise exception 'Unexpected verification function structure.';
    end if;

    v_updated := replace(
        v_original,
        v_anchor,
        v_protection || v_anchor
    );

    execute v_updated;
end;
$$;

-- Keep operational verification disabled.

revoke all on function
    public.submit_independent_player_identity_review(
        uuid,text,boolean,boolean,boolean,boolean,boolean,text
    )
from public, anon, authenticated;

commit;
