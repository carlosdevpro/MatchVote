begin;

revoke execute on function
    public.register_new_team_player(
        uuid,
        text,
        text,
        date,
        integer,
        text
    )
from public, anon, authenticated;

commit;