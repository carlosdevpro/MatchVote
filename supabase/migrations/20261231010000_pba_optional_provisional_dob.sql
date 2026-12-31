BEGIN;

-- Unknown DOB is allowed for provisional identities only.
ALTER TABLE public.player_identities ALTER COLUMN date_of_birth DROP NOT NULL;
ALTER TABLE public.player_identities ADD CONSTRAINT player_verified_requires_dob
CHECK (registration_status <> 'verified' OR date_of_birth IS NOT NULL);

-- Preserve the existing functions, privileges and other validation.
-- Fail closed if the live definition differs from the inspected version.

DO $patch$
DECLARE
    definition text := pg_catalog.pg_get_functiondef('public.register_provisional_team_player(uuid,text,text,date,integer,text)'::regprocedure);
    old_text text;
    new_text text;
BEGIN
    old_text := $old$if p_date_of_birth is null
       or p_date_of_birth > current_date$old$;
    new_text := $new$if p_date_of_birth > current_date$new$;
    IF strpos(definition, old_text) = 0 OR
       (length(definition) - length(replace(definition, old_text, ''))) <> length(old_text) THEN
        RAISE EXCEPTION 'Unexpected function definition: register_provisional_team_player(uuid,text,text,date,integer,text)';
    END IF;
    definition := replace(definition, old_text, new_text);
    old_text := $old$|| p_date_of_birth::text,$old$;
    new_text := $new$|| coalesce(p_date_of_birth::text, 'unknown'),$new$;
    IF strpos(definition, old_text) = 0 OR
       (length(definition) - length(replace(definition, old_text, ''))) <> length(old_text) THEN
        RAISE EXCEPTION 'Unexpected function definition: register_provisional_team_player(uuid,text,text,date,integer,text)';
    END IF;
    definition := replace(definition, old_text, new_text);
    old_text := $old$and pi.date_of_birth = p_date_of_birth
          and pm.team_id$old$;
    new_text := $new$and (pi.date_of_birth = p_date_of_birth
               or pi.date_of_birth is null or p_date_of_birth is null)
          and pm.team_id$new$;
    IF strpos(definition, old_text) = 0 OR
       (length(definition) - length(replace(definition, old_text, ''))) <> length(old_text) THEN
        RAISE EXCEPTION 'Unexpected function definition: register_provisional_team_player(uuid,text,text,date,integer,text)';
    END IF;
    definition := replace(definition, old_text, new_text);
    old_text := $old$when exists (
                select 1$old$;
    new_text := $new$when p_date_of_birth is not null and exists (
                select 1$new$;
    IF strpos(definition, old_text) = 0 OR
       (length(definition) - length(replace(definition, old_text, ''))) <> length(old_text) THEN
        RAISE EXCEPTION 'Unexpected function definition: register_provisional_team_player(uuid,text,text,date,integer,text)';
    END IF;
    definition := replace(definition, old_text, new_text);
    EXECUTE definition;
END;
$patch$;

DO $patch$
DECLARE
    definition text := pg_catalog.pg_get_functiondef('public.create_player_account_invitation(uuid,text,text,uuid)'::regprocedure);
    old_text text;
    new_text text;
BEGIN
    old_text := $old$    -- Apply age and registration restrictions.$old$;
    new_text := $new$    if v_player.date_of_birth is null then
        raise exception 'Date of birth must be supplied before an identity invitation.';
    end if;

    -- Apply age and registration restrictions.$new$;
    IF strpos(definition, old_text) = 0 OR
       (length(definition) - length(replace(definition, old_text, ''))) <> length(old_text) THEN
        RAISE EXCEPTION 'Unexpected function definition: create_player_account_invitation(uuid,text,text,uuid)';
    END IF;
    definition := replace(definition, old_text, new_text);
    EXECUTE definition;
END;
$patch$;

DO $patch$
DECLARE
    definition text := pg_catalog.pg_get_functiondef('public.accept_player_account_invitation(text)'::regprocedure);
    old_text text;
    new_text text;
BEGIN
    old_text := $old$    -- Recheck invitation validity under lock.$old$;
    new_text := $new$    if v_player.date_of_birth is null then
        raise exception 'Date of birth must be supplied before accepting an identity invitation.';
    end if;

    -- Recheck invitation validity under lock.$new$;
    IF strpos(definition, old_text) = 0 OR
       (length(definition) - length(replace(definition, old_text, ''))) <> length(old_text) THEN
        RAISE EXCEPTION 'Unexpected function definition: accept_player_account_invitation(text)';
    END IF;
    definition := replace(definition, old_text, new_text);
    EXECUTE definition;
END;
$patch$;

DO $patch$
DECLARE
    definition text := pg_catalog.pg_get_functiondef('public.reconcile_invited_player(text,uuid)'::regprocedure);
    old_text text;
    new_text text;
BEGIN
    old_text := $old$or v_source.date_of_birth
           <> v_target.date_of_birth then$old$;
    new_text := $new$or v_source.date_of_birth
           IS DISTINCT FROM v_target.date_of_birth then$new$;
    IF strpos(definition, old_text) = 0 OR
       (length(definition) - length(replace(definition, old_text, ''))) <> length(old_text) THEN
        RAISE EXCEPTION 'Unexpected function definition: reconcile_invited_player(text,uuid)';
    END IF;
    definition := replace(definition, old_text, new_text);
    EXECUTE definition;
END;
$patch$;

COMMIT;
