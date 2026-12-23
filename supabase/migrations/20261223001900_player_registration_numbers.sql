begin;

create function public.generate_player_registration_number()
returns text
language plpgsql
set search_path = ''
as $$
declare
  v_alphabet constant text :=
    'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  v_bytes bytea;
  v_code text := '';
  v_index integer;
begin
  v_bytes := extensions.gen_random_bytes(8);

  for v_index in 0..7 loop
    v_code := v_code || substr(
      v_alphabet,
      (get_byte(v_bytes, v_index) % 32) + 1,
      1
    );
  end loop;

  return v_code;
end;
$$;

alter table public.player_identities
  alter column registration_number
  set default public.generate_player_registration_number();

revoke all on function
  public.generate_player_registration_number()
from public, anon, authenticated;

commit;
