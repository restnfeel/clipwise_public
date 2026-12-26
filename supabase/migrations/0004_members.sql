-- 마이홈 1단계: 대표·관리자·직원 역할, 초대, 계정 중지, 업무 지식 인계
begin;

alter table public.users add column if not exists site_role text not null default 'staff';
alter table public.users drop constraint if exists users_site_role_check;
alter table public.users add constraint users_site_role_check check (site_role in ('representative', 'admin', 'staff'));

alter table public.users drop constraint if exists users_status_check;
alter table public.users add constraint users_status_check check (status in ('active', 'deleted', 'suspended'));

update public.users
set site_role = 'representative'
where id = (
  select id from public.users
  where status = 'active'
  order by created_at asc
  limit 1
)
and not exists (
  select 1 from public.users where site_role = 'representative' and status = 'active'
);

create table if not exists public.cw_member_invites (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  site_role text not null check (site_role in ('representative', 'admin', 'staff')),
  token_hash text not null unique,
  invited_by uuid not null,
  status text not null default 'pending' check (status in ('pending', 'accepted', 'revoked')),
  expires_at timestamptz not null,
  accepted_user_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists cw_member_invites_email_idx on public.cw_member_invites (email, status);

create table if not exists public.cw_knowledge_handoffs (
  id uuid primary key default gen_random_uuid(),
  from_user_id uuid not null,
  to_user_id uuid not null,
  created_by uuid not null,
  created_at timestamptz not null default now(),
  unique (from_user_id, to_user_id)
);

create index if not exists cw_knowledge_handoffs_to_idx on public.cw_knowledge_handoffs (to_user_id);

do $$
declare t text;
begin
  foreach t in array array['cw_member_invites', 'cw_knowledge_handoffs'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant all on public.%I to service_role', t);
  end loop;
end $$;

commit;
