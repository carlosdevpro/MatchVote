begin;

do $$
declare
    v_original text;
    v_updated text;
    v_old text := 'from public.player_memberships m';
    v_new text := 'from public.pba_player_team_association_history m';
begin
    v_original := pg_get_functiondef(
        'public.has_pba_identity_review_conflict(uuid,text)'::regprocedure
    );

    if (
        length(v_original) -
        length(replace(v_original, v_old, ''))
    ) <> length(v_old) then
        raise exception 'Unexpected conflict function structure.';
    end if;

    v_updated := replace(
        v_original,
        v_old,
        v_new
    );

    execute v_updated;
end;
$$;

-- Protect historical associations from silent removal.

create trigger protect_pba_player_team_association_history
before update or delete or truncate
on public.pba_player_team_association_history
for each statement
execute function public.protect_pba_reviewer_associations();

revoke all on function
    public.has_pba_identity_review_conflict(uuid,text)
from public, anon, authenticated;

commit;
