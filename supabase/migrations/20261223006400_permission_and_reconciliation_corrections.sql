begin;

revoke all on function public.rls_auto_enable()
from public, anon, authenticated;

revoke all on function public.set_profile_updated_at()
from public, anon, authenticated;

revoke all on function public.update_event_schedule_version()
from public, anon, authenticated;

revoke all on function public.update_fixture_schedule_version()
from public, anon, authenticated;


do $migration$
declare
    v_definition text;
    v_membership_update text := $old$
    update public.player_memberships
    set player_id = v_target.id,
        updated_at = now()
    where id = v_membership_id;
$old$;

    v_acceptance_update text := $old$
    update public.player_account_invitations
    set status = 'accepted',
        accepted_by = v_user_id,
        accepted_at = now(),
        updated_at = now()
    where id = v_invitation.id;
$old$;

    v_corrected_update text := $new$
    -- Complete the audited reconciliation before
    -- changing the membership's player identity.

    update public.player_account_invitations
    set status = 'accepted',
        accepted_by = v_user_id,
        accepted_at = now(),
        revoked_at = null,
        updated_at = now()
    where id = v_invitation.id
    and status = 'pending';

    if not found then
        raise exception 'Invitation unavailable.';
    end if;

    -- Preserve the original membership and its history.

    update public.player_memberships
    set player_id = v_target.id,
        updated_at = now()
    where id = v_membership_id;
$new$;

begin

    select pg_catalog.pg_get_functiondef(
        'public.reconcile_invited_player(text,uuid)'::regprocedure
    )
    into v_definition;

    if strpos(v_definition, v_membership_update) = 0
        or strpos(v_definition, v_acceptance_update) = 0
    then
        raise exception
            'Reconciliation definition differs from audited version. No changes made.';
    end if;

    -- Remove the premature membership update.

    v_definition := replace(
        v_definition,
        v_membership_update,
        ''
    );

    -- Accept the invitation after recording the
    -- reconciliation audit, then transfer membership.

    v_definition := replace(
        v_definition,
        v_acceptance_update,
        v_corrected_update
    );

    execute v_definition;

end;
$migration$;


revoke all on function
    public.reconcile_invited_player(text, uuid)
from public, anon, authenticated;


-- Correct inconsistent historical revocation timestamps
-- only where a completed reconciliation is recorded.

update public.player_account_invitations i
set revoked_at = null,
    updated_at = clock_timestamp()
where i.status = 'accepted'
and i.revoked_at is not null
and exists (
    select 1
    from public.player_identity_reconciliations r
    where r.invitation_id = i.id
    and r.provisional_player_id = i.player_id
    and r.reconciled_by = i.accepted_by
);


-- Verify that no public application functions
-- remain executable by anonymous users.

do $$
begin
    if exists (
        select 1
        from pg_catalog.pg_proc p
        join pg_catalog.pg_namespace n
            on n.oid = p.pronamespace
        where n.nspname = 'public'
        and p.prokind = 'f'
        and pg_catalog.has_function_privilege(
            'anon', p.oid, 'EXECUTE'
        )
    ) then
        raise exception
            'Unexpected anonymous function access remains.';
    end if;
end;
$$;

notify pgrst, 'reload schema';

commit;
