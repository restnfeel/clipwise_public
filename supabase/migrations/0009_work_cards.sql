-- 업무카드 요청 대기열과, 대기열만 확인하는 PC 연결 키.
begin;

create table if not exists public.cw_work_card_requests (
  id uuid primary key default gen_random_uuid(),
  card_key text not null check (card_key in ('home_update')),
  requested_by uuid not null,
  status text not null default 'queued' check (status in ('queued', 'processing', 'proposed', 'failed', 'cancelled')),
  attempts integer not null default 0,
  claimed_by uuid,
  claimed_at timestamptz,
  lease_expires_at timestamptz,
  proposal_id uuid references public.cw_home_proposals(id) on delete set null,
  proposed_at timestamptz,
  failure_reason text,
  version integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists cw_work_card_requests_active_uidx
  on public.cw_work_card_requests (card_key)
  where status in ('queued', 'processing');
create index if not exists cw_work_card_requests_created_idx
  on public.cw_work_card_requests (card_key, created_at desc);
create index if not exists cw_work_card_requests_requester_idx
  on public.cw_work_card_requests (requested_by, created_at desc);

create table if not exists public.cw_work_card_workers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  token_hash text not null unique,
  token_prefix text not null,
  last_seen_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists cw_work_card_workers_user_idx
  on public.cw_work_card_workers (user_id, created_at desc);

alter table public.cw_work_card_requests enable row level security;
revoke all on public.cw_work_card_requests from anon, authenticated;
grant all on public.cw_work_card_requests to service_role;

alter table public.cw_work_card_workers enable row level security;
revoke all on public.cw_work_card_workers from anon, authenticated;
grant all on public.cw_work_card_workers to service_role;

commit;
