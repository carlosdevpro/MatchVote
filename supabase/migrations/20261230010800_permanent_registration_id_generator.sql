begin;

-- Reconstructed from applied SQL in development conversation.
create or replace function public.generate_player_registration_number()
returns text language plpgsql volatile set search_path = '' as $$
declare v_alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; v_bytes bytea; v_code text; v_index integer;
begin loop
v_bytes := extensions.gen_random_bytes(8); v_code := '';
for v_index in 0..7 loop v_code := v_code || substr(v_alphabet,(get_byte(v_bytes,v_index)%32)+1,1); end loop;
if v_code ~ '[A-Z]' and v_code ~ '[2-9]' then return v_code; end if;
end loop; end; $$;
do $migration$
declare v_definition text; v_old text := $old$                v_bytes := extensions.gen_random_bytes(8);
                v_number := '';

                for v_index in 0..7 loop
                    v_number := v_number || substr(
                        v_alphabet,
                        (get_byte(v_bytes, v_index) % 32) + 1,
                        1
                    );
                end loop;$old$;
begin
v_definition := pg_get_functiondef('public.complete_team_invitation_identity_review(uuid,boolean,boolean,boolean,boolean,boolean,text)'::regprocedure);
if strpos(v_definition,v_old)=0 then raise exception 'Expected function rule not found'; end if;
v_definition := replace(v_definition,v_old,$new$                v_number := public.generate_player_registration_number();$new$);
v_definition := replace(v_definition, '    v_alphabet text := ''ABCDEFGHJKLMNPQRSTUVWXYZ23456789'';', '');
v_definition := replace(v_definition, '    v_bytes bytea;', '');
v_definition := replace(v_definition, '    v_index integer;', '');
execute v_definition;
end; $migration$;
revoke all on function public.complete_team_invitation_identity_review(uuid,boolean,boolean,boolean,boolean,boolean,text) from public,anon,authenticated;
revoke all on function public.generate_player_registration_number() from public,anon,authenticated;
do $$ declare v_code text; begin for i in 1..10000 loop
v_code := public.generate_player_registration_number();
if v_code is null or v_code !~ '^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{8}$' or v_code !~ '[A-Z]' or v_code !~ '[2-9]' then raise exception 'Invalid registration ID generated.'; end if;
end loop; end; $$;

commit;
