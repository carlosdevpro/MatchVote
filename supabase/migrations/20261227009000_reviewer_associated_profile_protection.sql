begin;

alter table public.pba_reviewer_account_associations
add constraint pba_reviewer_associated_profile_fkey
foreign key (associated_user_id)
references public.profiles(id)
on delete restrict;

commit;
