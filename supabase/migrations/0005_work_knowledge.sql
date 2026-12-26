-- 마이홈 2단계: 내 업무 지식 범위. 회사 지식 승인은 3단계에서 다룬다.
begin;

alter table public.cw_knowledge_items
  add column if not exists knowledge_scope text not null default 'personal';

alter table public.cw_knowledge_items drop constraint if exists cw_knowledge_items_knowledge_scope_check;
alter table public.cw_knowledge_items
  add constraint cw_knowledge_items_knowledge_scope_check
  check (knowledge_scope in ('personal', 'company'));

alter table public.cw_knowledge_items drop constraint if exists cw_knowledge_items_type_check;
alter table public.cw_knowledge_items
  add constraint cw_knowledge_items_type_check
  check (type in ('meeting', 'document', 'transcript', 'insight', 'blog', 'decision', 'todo', 'knowhow'));

create index if not exists cw_knowledge_items_scope_idx
  on public.cw_knowledge_items (knowledge_scope, status, updated_at desc);

commit;
