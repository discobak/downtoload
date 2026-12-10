# Downtoload

Catálogo de projetos e apps **grátis** para baixar — com ícones, versão, bio,
variantes por plataforma (Android, Windows, Linux, macOS, iOS, Web) e um
**painel do dono** para cadastrar tudo.

- Site 100% estático (HTML + CSS + JS), pronto para **GitHub + Vercel**
- Dados no **Supabase** (tabelas + Storage para ícones)
- Funciona também em **modo demo** (localStorage) antes de configurar o Supabase

---

## 1. Como rodar localmente

Não precisa de build. Duas opções:

**Abrir direto:**
```
clique duas vezes em index.html
```

**Ou com um servidor local (recomendado):**
```bash
npx serve .
# ou
python -m http.server 8080
```

Se o `js/config.js` estiver com as chaves preenchidas, o site já lê do Supabase.
Se estiver vazio, entra em **modo demo** com dados de exemplo.

---

## 2. Configurar o Supabase (uma vez)

### 2.1 Rodar o schema
1. Abra seu projeto no [supabase.com](https://supabase.com)
2. Vá em **SQL Editor → New query**
3. Cole todo o conteúdo de `supabase/schema.sql` e clique em **Run**

Isso cria:
- tabelas `projects` e `variants`
- índice e trigger de `updated_at`
- permissões e **RLS** (leitura pública, escrita só para logado)
- bucket `icons` (ícones) e `files` (downloads) + policies

### 2.2 Criar o usuário admin (e-mail real)
O Supabase **recusa e-mails de domínios que não existem** (erro
`Email address "..." is invalid`). Por isso `nonicon@downtoload.app` não
funciona: o domínio não tem registro MX.

1. **Authentication → Users → Add user**
2. E-mail: um **e-mail real seu** (Gmail, Outlook, etc.)
3. Senha: `565656`
4. Marque **Auto Confirm User** e salve

Depois entre no painel digitando **esse e-mail** + `565656`.

> Quer continuar digitando só `nonicon`? Preencha `ADMIN_EMAIL` em
> `js/config.js` com o e-mail real que você cadastrou. O site converte
> automaticamente.

### 2.3 Chaves
Em **Project Settings → API**, copie **Project URL** e **anon/publishable key**
e cole em `js/config.js`:

```js
window.DOWNTOLOAD_CONFIG = {
  SUPABASE_URL: "https://SEU-PROJETO.supabase.co",
  SUPABASE_ANON_KEY: "sb_publishable_...",
  ADMIN_USER: "nonicon",          // atalho usado no modo demo
  ADMIN_EMAIL: "",                // e-mail real do admin (opcional)
  ADMIN_EMAIL_DOMAIN: "downtoload.app",
  SITE_NAME: "Downtoload"
};
```

> A publishable/anon key é pública por design. **Nunca** use a `secret key`
> ou `service_role` no front-end.

---

## 3. Usar o painel

1. Abra `/admin.html`
2. Entre com o **e-mail real** cadastrado no Supabase + senha `565656`
   (no modo demo: `nonicon` / `565656`)
3. Clique em **+ Novo projeto**
4. Preencha nome, bio, descrição, versão, categoria e ícone
   (escolha um ícone SVG, cole uma URL ou envie uma imagem)
5. Em **Observações / como usar**, escreva instruções do tipo
   “extraia a pasta e abra install.exe”
6. Adicione as **variantes**: plataforma + rótulo + **arquivo do PC**
   (APK, EXE, MSI, ZIP, DMG, AppImage…) ou um link + tamanho.
   A plataforma é detectada pelo tipo do arquivo (ZIP fica com a que você escolher)
7. Salve — aparece na hora no catálogo

Recursos do painel:
- editar e excluir projetos
- marcar como **destaque** (vai para o topo)
- ícones SVG prontos, URL ou upload de imagem (bucket `icons`)
- **observações / como usar** em cada projeto (ex: “extraia a pasta e abra install.exe”)
- **upload do APK/instalador direto do PC** (bucket `files`) ou link externo
- estatísticas de projetos, links e destaques

> **Arquivos de download:** vão para o bucket `files` do Supabase Storage.
> No plano grátis o limite é **50 MB por arquivo** e **1 GB** de armazenamento.
>
> Para arquivos maiores (um APK de 200 MB, por exemplo), use o
> **GitHub Releases** (aceita até 2 GB por arquivo e é grátis):
> 1. No repositório do projeto, abra **Releases → Draft a new release**
> 2. Anexe o APK/ZIP/EXE e publique
> 3. Clique com o botão direito no arquivo anexado → **Copiar link**
> 4. No painel, cole esse link no campo da variante (sem enviar arquivo)
>
> O botão “Baixar” do site aponta direto para o link — o visitante não vê
> a página do GitHub.

---

## 4. Publicar no GitHub + Vercel

```bash
git init
git add .
git commit -m "Downtoload"
git branch -M main
git remote add origin https://github.com/SEU-USUARIO/downtoload.git
git push -u origin main
```

Na Vercel:
1. **Add New → Project** → importe o repositório
2. Framework Preset: **Other**
3. Build Command: *(vazio)*
4. Output Directory: *(vazio / raiz)*
5. **Deploy**

O site fica em `https://downtoload.vercel.app` (ou seu domínio).

---

## 5. Estrutura

```
Downtoload/
├─ index.html            catálogo (busca, categorias, cards, modal)
├─ admin.html            login + painel do dono
├─ css/style.css         tema claro, cards e responsivo
├─ js/
│  ├─ config.js          URL/key do Supabase (você preenche)
│  ├─ demo.js            catálogo de exemplo (modo demo)
│  ├─ store.js           camada de dados (Supabase ou localStorage)
│  ├─ app.js             lógica do catálogo
│  └─ admin.js           lógica do painel
├─ assets/logo.svg
├─ supabase/schema.sql   banco + RLS + storage
├─ vercel.json
└─ README.md
```

---

## 6. Personalização rápida

- **Cores:** edite as variáveis `--brand`, `--grad`, `--bg` no topo de `css/style.css`
- **Categorias:** lista `CATEGORIES` em `js/store.js`
- **Plataformas:** lista `PLATFORMS` em `js/store.js`
- **Nome/logo:** `index.html`, `admin.html` e `assets/logo.svg`
- **Modo demo:** apague o `localStorage` (`downtoload.projects.v1`) para resetar

---

## 7. Segurança

- Catálogo é público (SELECT liberado)
- Criar/editar/excluir exige usuário autenticado (RLS)
- A senha do admin **não fica no código** — quem valida é o Supabase Auth
- No modo demo, o login é local e serve apenas para testar a interface

Feito com **Downtoload** · grátis para sempre.
