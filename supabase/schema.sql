-- =====================================================================
--  Downtoload — banco de dados (Supabase)
--  Cole TUDO isto em: Supabase → SQL Editor → New query → Run.
--  Pode rodar mais de uma vez sem problema.
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------- tabelas
create table if not exists public.projects (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (char_length(name) between 1 and 80),
  bio         text not null default '' check (char_length(bio) <= 200),
  description text not null default '',
  notes       text not null default '',
  icon        text not null default 'app' check (char_length(icon) <= 2000),
  version     text not null default '1.0' check (char_length(version) <= 20),
  category    text not null default 'Outros' check (char_length(category) <= 40),
  owner       text not null default 'Discobak' check (char_length(owner) <= 60),
  featured    boolean not null default false,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- mantém bancos antigos atualizados
alter table public.projects add column if not exists notes text not null default '';
alter table public.projects add column if not exists owner text not null default 'Discobak';

create table if not exists public.variants (
  id         uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  platform   text not null default 'Outros' check (char_length(platform) <= 40),
  label      text not null default '' check (char_length(label) <= 80),
  url        text not null check (char_length(url) between 1 and 2000),
  size       text not null default '' check (char_length(size) <= 40),
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists projects_created_idx  on public.projects (created_at desc);
create index if not exists projects_featured_idx on public.projects (featured desc);
create index if not exists variants_project_idx  on public.variants (project_id);

-- ------------------------------------------------------- updated_at auto
create or replace function public.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end $$;

drop trigger if exists projects_touch on public.projects;
create trigger projects_touch
before update on public.projects
for each row execute function public.touch_updated_at();

-- -------------------------------------------------------------- permissões
grant select on public.projects to anon, authenticated;
grant select on public.variants to anon, authenticated;
grant insert, update, delete on public.projects to authenticated;
grant insert, update, delete on public.variants to authenticated;

-- ------------------------------------------------------------------- RLS
alter table public.projects enable row level security;
alter table public.variants enable row level security;

-- leitura pública
drop policy if exists "projects public read" on public.projects;
create policy "projects public read" on public.projects
  for select using (true);

drop policy if exists "variants public read" on public.variants;
create policy "variants public read" on public.variants
  for select using (true);

-- escrita só para o admin logado
drop policy if exists "projects admin insert" on public.projects;
create policy "projects admin insert" on public.projects
  for insert to authenticated with check (true);

drop policy if exists "projects admin update" on public.projects;
create policy "projects admin update" on public.projects
  for update to authenticated using (true) with check (true);

drop policy if exists "projects admin delete" on public.projects;
create policy "projects admin delete" on public.projects
  for delete to authenticated using (true);

drop policy if exists "variants admin insert" on public.variants;
create policy "variants admin insert" on public.variants
  for insert to authenticated with check (true);

drop policy if exists "variants admin update" on public.variants;
create policy "variants admin update" on public.variants
  for update to authenticated using (true) with check (true);

drop policy if exists "variants admin delete" on public.variants;
create policy "variants admin delete" on public.variants
  for delete to authenticated using (true);

-- ------------------------------------------------------- storage de ícones
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'icons',
  'icons',
  true,
  2097152,
  array['image/png', 'image/jpeg', 'image/svg+xml', 'image/webp', 'image/gif']
)
on conflict (id) do update set public = true;

drop policy if exists "icons public read" on storage.objects;
create policy "icons public read" on storage.objects
  for select using (bucket_id = 'icons');

drop policy if exists "icons auth insert" on storage.objects;
create policy "icons auth insert" on storage.objects
  for insert to authenticated with check (bucket_id = 'icons');

drop policy if exists "icons auth update" on storage.objects;
create policy "icons auth update" on storage.objects
  for update to authenticated using (bucket_id = 'icons') with check (bucket_id = 'icons');

drop policy if exists "icons auth delete" on storage.objects;
create policy "icons auth delete" on storage.objects
  for delete to authenticated using (bucket_id = 'icons');

-- --------------------------------------------------- storage de downloads
insert into storage.buckets (id, name, public, file_size_limit)
values ('files', 'files', true, 52428800)
on conflict (id) do update set public = true;

drop policy if exists "files public read" on storage.objects;
create policy "files public read" on storage.objects
  for select using (bucket_id = 'files');

drop policy if exists "files auth insert" on storage.objects;
create policy "files auth insert" on storage.objects
  for insert to authenticated with check (bucket_id = 'files');

drop policy if exists "files auth update" on storage.objects;
create policy "files auth update" on storage.objects
  for update to authenticated using (bucket_id = 'files') with check (bucket_id = 'files');

drop policy if exists "files auth delete" on storage.objects;
create policy "files auth delete" on storage.objects
  for delete to authenticated using (bucket_id = 'files');

-- =====================================================================
--  OPCIONAL: projetos de exemplo (descomente se quiser começar com dados)
-- =====================================================================
-- insert into public.projects (name, bio, description, icon, version, category, featured)
-- values (
--   'Phoenix',
--   'Navegador leve, rápido e sem anúncios.',
--   'Phoenix é um navegador focado em velocidade e privacidade.',
--   'browser', '4.6', 'Apps', true
-- );
--
-- insert into public.variants (project_id, platform, label, url, size)
-- select id, 'Android', 'APK universal', 'https://exemplo.com/phoenix.apk', '24 MB'
-- from public.projects where name = 'Phoenix';
