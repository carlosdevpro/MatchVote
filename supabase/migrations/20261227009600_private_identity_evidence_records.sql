begin;

create table public.pba_identity_evidence (
    id uuid primary key default gen_random_uuid(),

    player_registration_review_id uuid
        references public.player_registration_reviews(id)
        on delete restrict,

    team_invitation_identity_review_id uuid
        references public.team_invitation_identity_reviews(id)
        on delete restrict,

    uploaded_by uuid not null
        references public.profiles(id)
        on delete restrict,

    document_type text not null
        check (
            document_type in (
                'birth_certificate',
                'parent_guardian_photo_id',
                'adult_player_photo_id',
                'parental_authority_evidence',
                'additional_evidence'
            )
        ),

    storage_path text not null unique
        default (
            gen_random_uuid()::text || '/' ||
            gen_random_uuid()::text
        ),

    content_type text not null
        check (
            content_type in (
                'application/pdf',
                'image/jpeg',
                'image/png'
            )
        ),

    file_size_bytes bigint not null
        check (
            file_size_bytes between 1 and 10485760
        ),

    status text not null default 'pending_upload'
        check (
            status in (
                'pending_upload',
                'quarantined',
                'available_for_review',
                'rejected',
                'pending_deletion',
                'deleted'
            )
        ),

    created_at timestamptz not null default now(),
    uploaded_at timestamptz,
    deleted_at timestamptz,

    constraint pba_identity_evidence_single_review
        check (
            num_nonnulls(
                player_registration_review_id,
                team_invitation_identity_review_id
            ) = 1
        ),

    constraint pba_identity_evidence_deleted_timestamp
        check (
            (status = 'deleted') =
            (deleted_at is not null)
        )
);

create index pba_identity_evidence_player_review_idx
on public.pba_identity_evidence (
    player_registration_review_id
)
where player_registration_review_id is not null;

create index pba_identity_evidence_team_review_idx
on public.pba_identity_evidence (
    team_invitation_identity_review_id
)
where team_invitation_identity_review_id is not null;

create index pba_identity_evidence_uploader_idx
on public.pba_identity_evidence (uploaded_by);

alter table public.pba_identity_evidence
enable row level security;

revoke all on table public.pba_identity_evidence
from public, anon, authenticated;

commit;
