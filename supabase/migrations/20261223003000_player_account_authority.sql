begin;

-- ==========================================
-- 1. PARENT OR GUARDIAN AUTHORITY
-- ==========================================

create or replace function
public.is_authorised_player_guardian(
    p_player_id uuid
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
    select exists (
        select 1
        from public.player_account_links pal
        join public.player_identities pi
          on pi.id = pal.player_id
        where pal.player_id = p_player_id
          and pal.user_id = auth.uid()
          and pal.relationship in ('parent', 'guardian')
          and pal.status = 'active'
          and pal.approved_at is not null
          and pi.status = 'active'
          and pi.registration_status = 'verified'
    );
$$;

-- ==========================================
-- 2. INDEPENDENT ADULT PLAYER AUTHORITY
-- ==========================================

create or replace function
public.is_authorised_independent_player(
    p_player_id uuid
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
    select exists (
        select 1
        from public.player_account_links pal
        join public.player_identities pi
          on pi.id = pal.player_id
        where pal.player_id = p_player_id
          and pal.user_id = auth.uid()
          and pal.relationship = 'self'
          and pal.status = 'active'
          and pal.approved_at is not null
          and pi.status = 'active'
          and pi.registration_status = 'verified'
          and pi.date_of_birth <=
              (current_date - interval '18 years')::date
    );
$$;

-- ==========================================
-- 3. JUNIOR PLAYER ACCESS
-- ==========================================

create or replace function
public.is_authorised_junior_player(
    p_player_id uuid
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
    select exists (
        select 1
        from public.player_account_links junior
        join public.player_account_links guardian
          on guardian.id = junior.authorised_by_link_id
        join public.player_identities pi
          on pi.id = junior.player_id
        where junior.player_id = p_player_id
          and junior.user_id = auth.uid()
          and junior.relationship = 'junior'
          and junior.status = 'active'
          and junior.approved_at is not null
          and guardian.player_id = junior.player_id
          and guardian.user_id <> junior.user_id
          and guardian.relationship in ('parent', 'guardian')
          and guardian.status = 'active'
          and guardian.approved_at is not null
          and pi.status = 'active'
          and pi.registration_status = 'verified'
    );
$$;

-- ==========================================
-- 4. PERMANENT IDENTITY MANAGEMENT
-- ==========================================

create or replace function
public.can_manage_player_identity(
    p_player_id uuid
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
    select
        public.is_authorised_player_guardian(p_player_id)
        or
        public.is_authorised_independent_player(p_player_id);
$$;

-- ==========================================
-- 5. PLAYER PARTICIPATION ACCESS
-- ==========================================

create or replace function
public.can_access_player_participation(
    p_player_id uuid
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
    select
        public.can_manage_player_identity(p_player_id)
        or
        public.is_authorised_junior_player(p_player_id);
$$;

-- ==========================================
-- 6. RESTRICT FUNCTION ACCESS
-- ==========================================

revoke all on function
    public.is_authorised_player_guardian(uuid),
    public.is_authorised_independent_player(uuid),
    public.is_authorised_junior_player(uuid),
    public.can_manage_player_identity(uuid),
    public.can_access_player_participation(uuid)
from public, anon, authenticated;

commit;