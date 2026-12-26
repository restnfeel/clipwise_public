-- 마이홈 첫 화면 내용과, 공개 지식이 보일 홈 칸.
begin;
alter table public.cw_site_settings add column if not exists home jsonb;
alter table public.cw_knowledge_items add column if not exists home_section text
  check (home_section in ('service','case','faq','know','news'));
commit;
