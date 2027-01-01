-- 사람이 직접 표시한 지식만 블로그 공개 대상으로 둔다. 기본은 꺼짐.
begin;

alter table public.cw_knowledge_items
  add column if not exists blog_publish_eligible boolean not null default false;

alter table public.cw_knowledge_items
  add column if not exists blog_publish_eligible_at timestamptz;

create index if not exists cw_knowledge_items_blog_eligible_idx
  on public.cw_knowledge_items (blog_publish_eligible, updated_at desc)
  where blog_publish_eligible = true;

commit;
