begin;

update public.teams
set age_group = age_group || 's'
where age_group ~ '^Under [0-9]+$';

commit;
