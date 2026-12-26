-- 마이홈 3단계: 회사 지식 공유 요청과 승인
begin;

alter table public.cw_knowledge_items add column if not exists share_status text not null default 'none';
alter table public.cw_knowledge_items drop constraint if exists cw_knowledge_items_share_status_check;
alter table public.cw_knowledge_items
  add constraint cw_knowledge_items_share_status_check
  check (share_status in ('none', 'pending', 'approved', 'rejected'));

alter table public.cw_knowledge_items add column if not exists share_reject_reason text;
alter table public.cw_knowledge_items add column if not exists company_title text;
alter table public.cw_knowledge_items add column if not exists company_body text;
alter table public.cw_knowledge_items add column if not exists company_summary text;

create table if not exists public.cw_knowledge_share_requests (
  id uuid primary key default gen_random_uuid(),
  knowledge_item_id uuid not null references public.cw_knowledge_items(id) on delete cascade,
  requested_by uuid not null,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  reject_reason text,
  reviewed_by uuid,
  created_at timestamptz not null default now(),
  reviewed_at timestamptz
);

create index if not exists cw_knowledge_share_requests_status_idx
  on public.cw_knowledge_share_requests (status, created_at desc);
create index if not exists cw_knowledge_share_requests_item_idx
  on public.cw_knowledge_share_requests (knowledge_item_id, created_at desc);
create unique index if not exists cw_knowledge_share_requests_pending_uidx
  on public.cw_knowledge_share_requests (knowledge_item_id)
  where status = 'pending';

alter table public.cw_knowledge_share_requests enable row level security;
revoke all on public.cw_knowledge_share_requests from anon, authenticated;
grant all on public.cw_knowledge_share_requests to service_role;

commit;
