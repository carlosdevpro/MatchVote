begin;

-- PBA: Stage 6E.1
-- Permanent account preferences

alter table public.profiles
add column preferred_account_type text
    check (
        preferred_account_type in (
            'manager_coach',
            'player_parent_guardian'
        )
    );

-- Allow authenticated users to update
-- their own account preference.

grant update (preferred_account_type)
on public.profiles
to authenticated;

commit;