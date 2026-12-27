begin;

do $$
declare
    v_signature text;
    v_original text;
    v_updated text;
    v_guard text;
begin
    v_guard := E'\\1\n\n    if exists (\n        select 1\n        from public.player_registration_reviewers r\n        where r.user_id = p_recipient_user_id\n    ) then\n        raise exception ''Dedicated administrator accounts cannot participate in player invitations.'';\n    end if;\n';

    foreach v_signature in array array[
        'public.issue_invitation_verification_code(uuid,uuid,uuid,text)',
        'public.validate_invitation_verification_code(uuid,uuid,text,text)'
    ]
    loop
        v_original := pg_get_functiondef(
            v_signature::regprocedure
        );

        v_updated := regexp_replace(
            v_original,
            '(\mbegin\M)',
            v_guard,
            'i'
        );

        if v_updated = v_original then
            raise exception
                'Unable to protect function: %',
                v_signature;
        end if;

        execute v_updated;

        execute format(
            'revoke all on function %s from public, anon, authenticated',
            v_signature
        );

        execute format(
            'grant execute on function %s to service_role',
            v_signature
        );
    end loop;
end;
$$;

commit;
