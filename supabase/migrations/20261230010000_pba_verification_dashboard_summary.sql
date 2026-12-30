begin;

create function public.get_pba_verification_dashboard_summary()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
    if auth.uid() is null
        or not public.is_pba_identity_reviewer()
    then
        raise exception 'Reviewer authority required.';
    end if;

    if (auth.jwt()->>'aal') is distinct from 'aal2' then
        raise exception 'Multi-factor authentication is required.';
    end if;

    return jsonb_build_object(
        'pending_applications',
        (
            select count(*)
            from public.player_registration_reviews
            where status = 'pending'
        ) + (
            select count(*)
            from public.team_invitation_identity_reviews
            where status = 'pending'
        ),

        'documents_received',
        (
            select count(*)
            from public.pba_identity_evidence
            where status in (
                'quarantined',
                'available_for_review'
            )
        ),

        'awaiting_screening',
        (
            select count(*)
            from public.pba_identity_evidence
            where status = 'quarantined'
        ),

        'screened_documents',
        (
            select count(*)
            from public.pba_identity_evidence
            where status = 'available_for_review'
        ),

        'independent_review_required',
        (
            select count(*)
            from public.player_registration_reviews r
            where r.status = 'pending'
              and public.has_pba_identity_review_conflict(
                  r.id, 'player'
              )
        ) + (
            select count(*)
            from public.team_invitation_identity_reviews r
            where r.status = 'pending'
              and public.has_pba_identity_review_conflict(
                  r.id, 'team'
              )
        )
    );
end;
$$;

revoke all on function
    public.get_pba_verification_dashboard_summary()
from public, anon, authenticated;

grant execute on function
    public.get_pba_verification_dashboard_summary()
to authenticated;

commit;
