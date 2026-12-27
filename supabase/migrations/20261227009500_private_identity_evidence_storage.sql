begin;

insert into storage.buckets (
    id,
    name,
    public,
    file_size_limit,
    allowed_mime_types
)
values (
    'pba-identity-evidence',
    'pba-identity-evidence',
    false,
    10485760,
    array[
        'application/pdf',
        'image/jpeg',
        'image/png'
    ]::text[]
);

create policy "Restrict direct identity evidence access"
on storage.objects
as restrictive
for all
to anon, authenticated
using (
    bucket_id <> 'pba-identity-evidence'
)
with check (
    bucket_id <> 'pba-identity-evidence'
);

commit;
