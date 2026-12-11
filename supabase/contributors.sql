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
