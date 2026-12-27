begin;

revoke execute on function
    public.get_pending_player_identity_reviews()
from public, anon, authenticated;

revoke execute on function
    public.submit_independent_player_identity_review(
        uuid,
        text,
        boolean,
        boolean,
        boolean,
        boolean,
        boolean,
        text
    )
from public, anon, authenticated;

commit;
