begin;

create table public.pba_player_team_association_history (
    player_id uuid not null,
    team_id uuid not null,
    recorded_at timestamptz not null default now(),

    primary key (player_id, team_id),

    foreign key (player_id)
        references public.player_identities(id)
        on delete restrict,

    foreign key (team_id)
        references public.teams(id)
        on delete restrict
);

alter table public.pba_player_team_association_history
enable row level security;

revoke all on table
    public.pba_player_team_association_history
from public, anon, authenticated;

create function public.record_pba_player_team_association()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
    if tg_op in ('UPDATE', 'DELETE') then

        insert into public.pba_player_team_association_history (
            player_id,
            team_id
        )
        values (
            old.player_id,
            old.team_id
        )
        on conflict (player_id, team_id)
        do nothing;

    end if;

    if tg_op in ('INSERT', 'UPDATE') then

        insert into public.pba_player_team_association_history (
            player_id,
            team_id
        )
        values (
            new.player_id,
            new.team_id
        )
        on conflict (player_id, team_id)
        do nothing;

        return new;

    end if;

    return old;
end;
$$;

create trigger record_pba_player_team_association
after insert or update of player_id, team_id or delete
on public.player_memberships
for each row
execute function public.record_pba_player_team_association();

revoke all on function
    public.record_pba_player_team_association()
from public, anon, authenticated;

-- Preserve all currently known associations.

insert into public.pba_player_team_association_history (
    player_id,
    team_id
)
select distinct
    player_id,
    team_id
from public.player_memberships
on conflict (player_id, team_id)
do nothing;

commit;
