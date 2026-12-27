begin;

-- Lock registrar tables during removal.

lock table
    public.club_registrars,
    public.club_registrar_nominations,
    public.club_registrar_acceptances,
    public.club_authorisation_officers,
    public.club_team_affiliation_requests,
    public.club_registrar_lookup_events
in access exclusive mode;


-- Safety check: prevent deletion if records exist.

do $$
begin
    if exists (
        select 1 from public.club_registrars
    ) or exists (
        select 1 from public.club_registrar_nominations
    ) or exists (
        select 1 from public.club_registrar_acceptances
    ) or exists (
        select 1 from public.club_authorisation_officers
    ) or exists (
        select 1 from public.club_team_affiliation_requests
    ) or exists (
        select 1 from public.club_registrar_lookup_events
    ) then
        raise exception
            'Registrar records exist. Removal cancelled.';
    end if;
end;
$$;


-- Remove registrar-specific triggers.

drop trigger enforce_club_affiliation_expiry
on public.club_team_affiliation_requests;

drop trigger enforce_registrar_acceptance_deadline
on public.club_registrar_acceptances;

drop trigger enforce_registrar_acceptance_expiry
on public.club_registrar_acceptances;

drop trigger enforce_registrar_nomination_expiry
on public.club_registrar_nominations;

drop trigger record_club_affiliation_withdrawal
on public.club_team_affiliation_requests;

drop trigger record_registrar_acceptance_withdrawal
on public.club_registrar_acceptances;

drop trigger record_registrar_nomination_withdrawal
on public.club_registrar_nominations;


-- Remove registrar-specific application functions.

drop function public.accept_club_registrar_nomination(
    uuid, boolean
);

drop function public.get_my_club_affiliation_requests();

drop function public.get_my_club_registrar_nominations();

drop function public.get_pending_club_registrar_reviews();

drop function public.get_team_club_requests(uuid);

drop function public.review_club_registrar_application(
    uuid, boolean, text, uuid
);

drop function public.review_club_team_affiliation(
    uuid, boolean
);

drop function public.withdraw_team_club_request(
    uuid, text
);


-- Remove nomination and lookup functions.

drop function public.nominate_club_registrar(
    uuid, text, text, text, uuid
);

drop function public.nominate_club_registrar_internal(
    uuid, text, text, text, uuid
);

drop function public.find_club_registrar(
    uuid, text
);

drop function public.find_club_registrar_internal(
    uuid, text
);


-- Remove registrar-specific trigger functions.

drop function public.enforce_club_request_expiry();

drop function public.enforce_registrar_acceptance_deadline();

drop function public.record_club_request_withdrawal();


-- Remove registrar-specific tables.
-- Associated indexes and table constraints
-- are removed automatically.

drop table public.club_registrar_acceptances;

drop table public.club_team_affiliation_requests;

drop table public.club_registrar_nominations;

drop table public.club_registrars;

drop table public.club_authorisation_officers;

drop table public.club_registrar_lookup_events;


-- Existing clubs, teams, players, memberships
-- and independent player identity reviewers
-- are deliberately preserved.

commit;
