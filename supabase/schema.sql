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
  version    text not null default '' check (char_length(version) <= 20),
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



-- =====================================================================
--  Downtoload — DTL Contributors
--  Cole TUDO isto em: Supabase → SQL Editor → New query → Run.
--  Idempotente: pode rodar mais de uma vez.
--
--  Regras:
--  * Contas TOP (painel completo): hullamariah@gmail.com e arthurg.santos@proton.me
--  * Contribuidor aprovado: publica até daily_limit (3) apps NOVOS por dia,
--    com o dono travado no nome dele, e só edita/exclui os próprios apps.
--  * Aprovação automática ao se candidatar (nasce 'approved').
--  * Recusado/revogado no painel: não escreve nada.
-- =====================================================================

-- ---------------------------------------------------------------- funções
-- (check desligado: estas funções leem `contributors`, criada logo abaixo)
set check_function_bodies = off;

create or replace function public.is_top_admin()
returns boolean
language sql stable
as $$
  select auth.role() = 'authenticated'
     and lower(coalesce(auth.jwt() ->> 'email', '')) in
         ('hullamariah@gmail.com', 'arthurg.santos@proton.me', 'zk4yy@proton.me', 'windowsntliker@yahoo.com');
$$;

create or replace function public.is_approved_contributor()
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.contributors
    where user_id = auth.uid() and status = 'approved'
  );
$$;

create or replace function public.contributor_name()
returns text
language sql stable security definer set search_path = public
as $$
  select name from public.contributors where user_id = auth.uid() limit 1;
$$;

create or replace function public.can_edit_project(pid uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select public.is_top_admin() or exists (
    select 1 from public.projects p
    where p.id = pid and p.author_id = auth.uid()
  ) and public.is_approved_contributor();
$$;

set check_function_bodies = on;

-- ------------------------------------------------------------- contributors
create table if not exists public.contributors (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid unique,
  email       text not null unique check (char_length(email) between 3 and 120),
  name        text not null check (char_length(name) between 1 and 60),
  website     text not null default '',
  about       text not null default '',
  status      text not null default 'pending'
              check (status in ('pending', 'approved', 'rejected')),
  daily_limit integer not null default 3 check (daily_limit between 0 and 100),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create index if not exists contributors_created_idx on public.contributors (created_at desc);

grant select on public.contributors to authenticated;
grant insert, update on public.contributors to authenticated;

alter table public.contributors enable row level security;

drop policy if exists "contributors select own or admin" on public.contributors;
create policy "contributors select own or admin" on public.contributors
  for select to authenticated
  using (
    public.is_top_admin()
    or user_id = auth.uid()
    or lower(email) = lower(coalesce(auth.jwt() ->> 'email', ''))
  );

drop policy if exists "contributors insert own pending" on public.contributors;
drop policy if exists "contributors insert own approved" on public.contributors;
create policy "contributors insert own approved" on public.contributors
  for insert to authenticated
  with check (
    user_id = auth.uid()
    and status = 'approved'
    and lower(email) = lower(coalesce(auth.jwt() ->> 'email', ''))
  );

drop policy if exists "contributors update own or admin" on public.contributors;
create policy "contributors update own or admin" on public.contributors
  for update to authenticated
  using (
    public.is_top_admin()
    or user_id = auth.uid()
    or lower(email) = lower(coalesce(auth.jwt() ->> 'email', ''))
  )
  with check (
    public.is_top_admin()
    or user_id = auth.uid()
    or lower(email) = lower(coalesce(auth.jwt() ->> 'email', ''))
  );

drop policy if exists "contributors admin delete" on public.contributors;
create policy "contributors admin delete" on public.contributors
  for delete to authenticated
  using (public.is_top_admin());

-- contribuidor não muda o próprio status nem o limite (só top admin)
create or replace function public.guard_contributor_update()
returns trigger
language plpgsql
as $$
begin
  if public.is_top_admin() then
    return new;
  end if;
  new.status := old.status;
  new.daily_limit := old.daily_limit;
  new.email := old.email;
  -- só pode vincular a linha (sem dono) à própria conta
  if old.user_id is null and new.user_id = auth.uid() then
    null;
  else
    new.user_id := old.user_id;
  end if;
  return new;
end $$;

drop trigger if exists contributors_guard on public.contributors;
create trigger contributors_guard
  before update on public.contributors
  for each row execute function public.guard_contributor_update();

-- ----------------------------------------------------------------- projects
alter table public.projects add column if not exists author_id uuid;
create index if not exists projects_author_idx on public.projects (author_id);

-- versões por download (editor lista versoes; vazio = versao do projeto)
alter table public.variants add column if not exists version text not null default '' check (char_length(version) <= 20);
update public.variants v
set version = p.version
from public.projects p
where v.project_id = p.id and v.version = '';

-- dono sempre preenchido
alter table public.projects alter column owner set not null;
alter table public.projects drop constraint if exists projects_owner_nonempty;
alter table public.projects add constraint projects_owner_nonempty
  check (char_length(btrim(owner)) >= 1);

-- limite diário + dono travado (vale na inserção)
create or replace function public.enforce_project_insert()
returns trigger
language plpgsql
as $$
declare
  lim integer;
  cnt integer;
  dia_inicio timestamptz;
begin
  if public.is_top_admin() then
    return new;
  end if;

  select daily_limit into lim
  from public.contributors
  where user_id = auth.uid() and status = 'approved';

  if lim is null then
    raise exception 'Sua conta ainda não foi aprovada como contribuidor.'
      using errcode = '42501';
  end if;

  if new.author_id is null then
    new.author_id := auth.uid();
  end if;

  if new.author_id <> auth.uid() then
    raise exception 'Você só pode publicar como você mesmo.'
      using errcode = '42501';
  end if;

  if lower(btrim(new.owner)) <> lower(btrim(public.contributor_name())) then
    raise exception 'O dono da publicação deve ser o seu nome de contribuidor.'
      using errcode = '42501';
  end if;

  dia_inicio := ((now() at time zone 'America/Sao_Paulo')::date)::timestamp
                at time zone 'America/Sao_Paulo';
  select count(*) into cnt
  from public.projects
  where author_id = auth.uid() and created_at >= dia_inicio;

  if cnt >= lim then
    raise exception 'Limite diário atingido: % de % publicações hoje. Volte amanhã.', cnt, lim
      using errcode = '42501';
  end if;

  new.featured := false;
  return new;
end $$;

drop trigger if exists projects_enforce_insert on public.projects;
create trigger projects_enforce_insert
  before insert on public.projects
  for each row execute function public.enforce_project_insert();

-- na edição: contribuidor não troca autor/dono nem se dá destaque
create or replace function public.guard_project_update()
returns trigger
language plpgsql
as $$
begin
  if public.is_top_admin() then
    return new;
  end if;

  if not public.is_approved_contributor() then
    raise exception 'Sua conta ainda não foi aprovada como contribuidor.'
      using errcode = '42501';
  end if;

  new.author_id := old.author_id;

  if lower(btrim(new.owner)) <> lower(btrim(public.contributor_name())) then
    raise exception 'O dono da publicação deve ser o seu nome de contribuidor.'
      using errcode = '42501';
  end if;

  new.featured := old.featured;
  return new;
end $$;

drop trigger if exists projects_guard_update on public.projects;
create trigger projects_guard_update
  before update on public.projects
  for each row execute function public.guard_project_update();

-- ---------------------------------------------------------------------- RLS
-- substitui as regras antigas ("qualquer logado escreve tudo")
drop policy if exists "projects admin insert" on public.projects;
drop policy if exists "projects admin update" on public.projects;
drop policy if exists "projects admin delete" on public.projects;
drop policy if exists "variants admin insert" on public.variants;
drop policy if exists "variants admin update" on public.variants;
drop policy if exists "variants admin delete" on public.variants;

create policy "projects insert rules" on public.projects
  for insert to authenticated
  with check (
    public.is_top_admin()
    or (
      public.is_approved_contributor()
      and author_id = auth.uid()
      and lower(btrim(owner)) = lower(btrim(public.contributor_name()))
    )
  );

create policy "projects update rules" on public.projects
  for update to authenticated
  using (
    public.is_top_admin()
    or (public.is_approved_contributor() and author_id = auth.uid())
  )
  with check (
    public.is_top_admin()
    or (
      public.is_approved_contributor()
      and author_id = auth.uid()
      and lower(btrim(owner)) = lower(btrim(public.contributor_name()))
    )
  );

create policy "projects delete rules" on public.projects
  for delete to authenticated
  using (
    public.is_top_admin()
    or (public.is_approved_contributor() and author_id = auth.uid())
  );

create policy "variants insert rules" on public.variants
  for insert to authenticated
  with check (public.can_edit_project(project_id));

create policy "variants update rules" on public.variants
  for update to authenticated
  using (public.can_edit_project(project_id))
  with check (public.can_edit_project(project_id));

create policy "variants delete rules" on public.variants
  for delete to authenticated
  using (public.can_edit_project(project_id));

-- ------------------------------------------------------------ storage (upload)
-- regras antigas: qualquer authenticated enviava em qualquer lugar
drop policy if exists "icons auth insert" on storage.objects;
drop policy if exists "icons auth update" on storage.objects;
drop policy if exists "icons auth delete" on storage.objects;
drop policy if exists "files auth insert" on storage.objects;
drop policy if exists "files auth update" on storage.objects;
drop policy if exists "files auth delete" on storage.objects;

create policy "icons insert rules" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'icons'
    and (
      public.is_top_admin()
      or ((storage.foldername(name))[1] = auth.uid()::text and public.is_approved_contributor())
    )
  );

create policy "icons update rules" on storage.objects
  for update to authenticated
  using (
    bucket_id = 'icons'
    and (
      public.is_top_admin()
      or ((storage.foldername(name))[1] = auth.uid()::text and public.is_approved_contributor())
    )
  )
  with check (
    bucket_id = 'icons'
    and (
      public.is_top_admin()
      or ((storage.foldername(name))[1] = auth.uid()::text and public.is_approved_contributor())
    )
  );

create policy "icons delete rules" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'icons'
    and (
      public.is_top_admin()
      or ((storage.foldername(name))[1] = auth.uid()::text and public.is_approved_contributor())
    )
  );

create policy "files insert rules" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'files'
    and (
      public.is_top_admin()
      or ((storage.foldername(name))[1] = auth.uid()::text and public.is_approved_contributor())
    )
  );

create policy "files update rules" on storage.objects
  for update to authenticated
  using (
    bucket_id = 'files'
    and (
      public.is_top_admin()
      or ((storage.foldername(name))[1] = auth.uid()::text and public.is_approved_contributor())
    )
  )
  with check (
    bucket_id = 'files'
    and (
      public.is_top_admin()
      or ((storage.foldername(name))[1] = auth.uid()::text and public.is_approved_contributor())
    )
  );

create policy "files delete rules" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'files'
    and (
      public.is_top_admin()
      or ((storage.foldername(name))[1] = auth.uid()::text and public.is_approved_contributor())
    )
  );
