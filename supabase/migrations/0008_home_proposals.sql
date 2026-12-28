-- 홈 수정안. 사람이 반영하기 전에는 실제 홈 내용과 따로 보관한다.
begin;

create table if not exists public.cw_home_proposals (
  id uuid primary key default gen_random_uuid(),
  created_by uuid not null,
  summary text not null default '',
  items jsonb not null default '[]'::jsonb,
  version integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists cw_home_proposals_created_idx
  on public.cw_home_proposals (created_at desc);
create index if not exists cw_home_proposals_creator_idx
  on public.cw_home_proposals (created_by, created_at desc);

alter table public.cw_home_proposals enable row level security;
revoke all on public.cw_home_proposals from anon, authenticated;
grant all on public.cw_home_proposals to service_role;

commit;
