-- 공개 요청이 블로그 공개까지 뜻하는지 저장한다. 기존 회사 지식 요청은 그대로 둔다.
begin;
alter table public.cw_knowledge_share_requests
  add column if not exists publish_to_blog boolean not null default false;
commit;
