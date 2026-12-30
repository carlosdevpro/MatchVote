begin;

create function public.get_pba_admin_verification_applications()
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

    return coalesce(
        (
            select jsonb_agg(
                jsonb_build_object(
                    'review_id', q.review_id,
                    'review_type', q.review_type,
                    'player_id', q.player_id,
                    'first_name', p.first_name,
                    'last_name', p.last_name,
                    'relationship', q.relationship,
                    'submitted_at', q.submitted_at,
                    'documents', coalesce(
                        (
                            select jsonb_agg(
                                jsonb_build_object(
                                    'evidence_id', e.id,
                                    'document_type', e.document_type,
                                    'status', e.status,
                                    'uploaded_at', e.uploaded_at
                                )
                                order by e.created_at
                            )
                            from public.pba_identity_evidence e
                            where (
                                (
                                    q.review_type = 'player'
                                    and e.player_registration_review_id
                                        = q.review_id
                                )
                                or
                                (
                                    q.review_type = 'team'
                                    and e.team_invitation_identity_review_id
                                        = q.review_id
                                )
                            )
                            and e.status in (
                                'quarantined',
                                'available_for_review',
                                'rejected'
                            )
                        ),
                        '[]'::jsonb
                    )
                )
                order by q.submitted_at desc
            )
            from (
                select
                    r.id as review_id,
                    'player'::text as review_type,
                    i.player_id,
                    i.relationship::text as relationship,
                    r.created_at as submitted_at
                from public.player_registration_reviews r
                join public.player_account_invitations i
                    on i.id = r.invitation_id
                where r.status = 'pending'

                union all

                select
                    r.id,
                    'team'::text,
                    r.player_id,
                    a.relationship::text,
                    r.created_at
                from public.team_invitation_identity_reviews r
                join public.team_invitation_registration_requests a
                    on a.id = r.registration_request_id
                where r.status = 'pending'
                  and a.withdrawn_at is null
            ) q
            join public.player_identities p
                on p.id = q.player_id
            where not public.has_pba_identity_review_conflict(
                q.review_id,
                q.review_type
            )
        ),
        '[]'::jsonb
    );
end;
$$;

revoke all on function
    public.get_pba_admin_verification_applications()
from public, anon, authenticated;

grant execute on function
    public.get_pba_admin_verification_applications()
to authenticated;

commit;
