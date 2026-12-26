-- 사이트 이름·로고 설정 (한 줄만 사용)
create table if not exists public.cw_site_settings (
  id smallint primary key default 1 check (id = 1),
  brand_name text check (brand_name is null or char_length(brand_name) between 1 and 40),
  logo_data_url text check (logo_data_url is null or char_length(logo_data_url) <= 300000),
  updated_by uuid,
  updated_at timestamptz not null default now()
);
alter table public.cw_site_settings enable row level security;
revoke all on public.cw_site_settings from anon, authenticated;
grant all on public.cw_site_settings to service_role;
