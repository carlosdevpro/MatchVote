begin;

do $$
declare
    v_function regprocedure;
    v_original text;
    v_updated text;
begin
    foreach v_function in array array[
        'public.get_pending_player_identity_reviews()'::regprocedure,
        'public.submit_independent_player_identity_review(uuid,text,boolean,boolean,boolean,boolean,boolean,text)'::regprocedure
    ]
    loop
        v_original := pg_get_functiondef(v_function);

        v_updated := regexp_replace(
            v_original,
            '(\mbegin\M)',
            E'\\1\n\n    if (auth.jwt() ->> ''aal'') is distinct from ''aal2'' then\n        raise exception ''Multi-factor authentication is required for identity verification.'';\n    end if;\n',
            'i'
        );

        if v_updated = v_original then
            raise exception
                'Unable to secure reviewer function: %',
                v_function;
        end if;

        execute v_updated;
    end loop;
end;
$$;

revoke all on function
    public.get_pending_player_identity_reviews()
from public, anon, authenticated;

grant execute on function
    public.get_pending_player_identity_reviews()
to authenticated;

revoke all on function
    public.submit_independent_player_identity_review(
        uuid, text, boolean, boolean,
        boolean, boolean, boolean, text
    )
from public, anon, authenticated;

grant execute on function
    public.submit_independent_player_identity_review(
        uuid, text, boolean, boolean,
        boolean, boolean, boolean, text
    )
to authenticated;

commit;
