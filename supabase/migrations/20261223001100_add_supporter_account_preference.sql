begin;

-- PBA: Extend account preferences to include supporters.

alter table public.profiles
drop constraint profiles_preferred_account_type_check;

alter table public.profiles
add constraint profiles_preferred_account_type_check
check (
    preferred_account_type in (
        'manager_coach',
        'player_parent_guardian',
        'supporter_fan'
    )
);

commit;
