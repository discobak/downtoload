// Camada de dados: Supabase quando configurado, localStorage no modo demo.
(function () {
  const cfg = Object.assign(
    {
      SUPABASE_URL: "",
      SUPABASE_ANON_KEY: "",
      ADMIN_USER: "nonicon",
      ADMIN_EMAIL: "",
      ADMIN_EMAIL_DOMAIN: "downtoload.app",
      ADMIN_EMAILS: [],
      SITE_NAME: "Downtoload"
    },
    window.DOWNTOLOAD_CONFIG || {}
  );

  const configured = !!(cfg.SUPABASE_URL && cfg.SUPABASE_ANON_KEY);
  let client = null;
  if (configured && window.supabase && typeof window.supabase.createClient === "function") {
    try {
      client = window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY);
    } catch (e) {
      console.error("Supabase:", e);
      client = null;
    }
  }
  const demo = !client;

  const LS_KEY = "downtoload.projects.v1";
  const SESSION_KEY = "downtoload.demo.session";
  const DEMO_PASSWORD = "565656";

  // Limite do plano grátis do Supabase para cada arquivo no Storage.
  const MAX_UPLOAD_BYTES = 50 * 1024 * 1024;

  function friendlyUploadError(error) {
    const text = `${error && error.message ? error.message : ""} ${error && error.statusCode ? error.statusCode : ""}`;
    if (/maximum allowed size|payload too large|entity too large|413/i.test(text)) {
      return new Error(
        "O arquivo passa do limite de 50 MB por arquivo do Supabase (plano grátis). " +
          "Comprima o arquivo ou use um link externo (GitHub Releases, Google Drive…)."
      );
    }
    return error;
  }

  const CATEGORIES = ["Apps", "Jogos", "Ferramentas", "Design", "Mídia", "Sites", "Outros"];

  const PLATFORMS = [
    { name: "Android" },
    { name: "Windows" },
    { name: "macOS" },
    { name: "Linux" },
    { name: "iOS" },
    { name: "Web" },
    { name: "Outros" }
  ];

  function demoData() {
    let raw = null;
    try {
      raw = localStorage.getItem(LS_KEY);
    } catch (e) {
      raw = null;
    }
    if (!raw) {
      const seed = window.DL_DEMO || [];
      try {
        localStorage.setItem(LS_KEY, JSON.stringify(seed));
      } catch (e) {}
      return seed;
    }
    try {
      return JSON.parse(raw);
    } catch (e) {
      return [];
    }
  }

  function demoSet(list) {
    try {
      localStorage.setItem(LS_KEY, JSON.stringify(list));
    } catch (e) {
      throw new Error("Não foi possível salvar localmente (armazenamento cheio).");
    }
  }

  function normalize(project) {
    const variants = (project.variants || [])
      .slice()
      .sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0));
    return Object.assign({}, project, { variants });
  }

  async function listProjects() {
    if (demo) return demoData().map(normalize);

    const { data, error } = await client
      .from("projects")
      .select("*, variants(*)")
      .order("featured", { ascending: false })
      .order("created_at", { ascending: false });

    if (error) {
      // Tabelas ainda não criadas? Mostra os dados de exemplo e avisa.
      if (
        error.code === "PGRST205" ||
        /could not find the table|relation .* does not exist/i.test(error.message || "")
      ) {
        window.DL.needsSetup = true;
        return demoData().map(normalize);
      }
      throw error;
    }
    return (data || []).map(normalize);
  }

  async function currentUser() {
    if (demo) {
      return sessionStorage.getItem(SESSION_KEY)
        ? { id: "demo-admin", email: mapEmail(cfg.ADMIN_USER) }
        : null;
    }
    const { data } = await client.auth.getSession();
    return data.session ? data.session.user : null;
  }

  async function uidPrefix() {
    if (demo) return "";
    const user = await currentUser();
    return user && user.id ? user.id + "/" : "";
  }

  function fileToDataUrl(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(new Error("Falha ao ler a imagem."));
      reader.readAsDataURL(file);
    });
  }

  async function uploadIcon(file) {
    if (demo) return fileToDataUrl(file);

    const ext = (file.name.split(".").pop() || "png")
      .toLowerCase()
      .replace(/[^a-z0-9]/g, "");
    const path = `${await uidPrefix()}icons/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;

    const { error } = await client.storage.from("icons").upload(path, file, {
      cacheControl: "31536000",
      upsert: false,
      contentType: file.type
    });
    if (error) throw error;

    return client.storage.from("icons").getPublicUrl(path).data.publicUrl;
  }

  async function uploadFile(file) {
    if (demo) {
      if (file.size > 2 * 1024 * 1024) {
        throw new Error(
          "No modo demo só dá para enviar arquivos até 2 MB. Configure o Supabase para enviar APKs e instaladores maiores."
        );
      }
      return fileToDataUrl(file);
    }

    if (file.size > MAX_UPLOAD_BYTES) {
      throw new Error(
        `"${file.name}" tem ${(file.size / 1024 / 1024).toFixed(0)} MB e passa do limite de 50 MB por arquivo do Supabase. ` +
          "Comprima o arquivo ou use um link externo (GitHub Releases, Google Drive…)."
      );
    }

    const safeName = String(file.name || "arquivo")
      .normalize("NFKD")
      .replace(/[^\w.-]+/g, "-")
      .slice(-70);
    const path = `${await uidPrefix()}files/${Date.now()}-${Math.random().toString(36).slice(2, 8)}-${safeName}`;

    const { error } = await client.storage.from("files").upload(path, file, {
      cacheControl: "31536000",
      upsert: false,
      contentType: file.type || "application/octet-stream"
    });
    if (error) throw friendlyUploadError(error);

    return client.storage.from("files").getPublicUrl(path).data.publicUrl;
  }

  function cleanVariants(variants) {
    // Corta nos limites do banco pra nunca violar check constraint (label<=80 etc.).
    return (variants || [])
      .filter((v) => v.url && String(v.url).trim())
      .map((v, i) => ({
        version: String(v.version || "").trim().slice(0, 20),
        platform: String(v.platform || "Outros").trim().slice(0, 40),
        label: String(v.label || "").trim().slice(0, 80),
        url: (function () {
          const u = String(v.url || "").trim();
          const full =
            /^(https?:)?\/\//i.test(u) || /^(data:|mailto:|tel:|#|\/)/i.test(u) ? u : "https://" + u;
          return full.slice(0, 2000);
        })(),
        size: String(v.size || "").trim().slice(0, 40),
        sort_order: i
      }));
  }

  async function saveProject(project, variants, id) {
    const authorId = project.author_id || (demo ? null : (await currentUser() || {}).id || null);
    const payload = {
      name: String(project.name || "").trim().slice(0, 80),
      bio: String(project.bio || "").trim().slice(0, 200),
      description: project.description || "",
      notes: project.notes || "",
      icon: String(project.icon || "app").slice(0, 2000),
      version: String(project.version || "1.0").trim().slice(0, 20),
      category: String(project.category || "Outros").trim().slice(0, 40),
      owner: String(project.owner || "").trim().slice(0, 60) || "Discobak",
      featured: !!project.featured,
      author_id: authorId
    };
    const rows = cleanVariants(variants);

    if (demo) {
      const list = demoData();
      const now = new Date().toISOString();
      if (id) {
        const next = list.map((p) =>
          p.id === id
            ? Object.assign({}, p, payload, { variants: rows, updated_at: now })
            : p
        );
        demoSet(next);
        return id;
      }
      const entry = Object.assign(
        { id: "dem-" + Date.now(), created_at: now, updated_at: now },
        payload,
        { variants: rows }
      );
      demoSet([entry].concat(list));
      return entry.id;
    }

    // Escreve o projeto. Se o banco ainda não tiver as colunas `owner`/
    // `author_id` (schema.sql antigo), tenta de novo sem elas em vez de falhar.
    async function writeProject() {
      const attempt = (p) =>
        id
          ? client.from("projects").update(p).eq("id", id)
          : client.from("projects").insert(p).select("id").single();
      const body = Object.assign({}, payload);
      let res = await attempt(body);
      for (const optional of ["author_id", "owner"]) {
        const msg = (res.error && res.error.message) || "";
        if (res.error && new RegExp(optional, "i").test(msg) && /column|schema cache|could not find/i.test(msg)) {
          delete body[optional];
          res = await attempt(body);
        } else {
          break;
        }
      }
      if (res.error) throw res.error;
      return id || res.data.id;
    }

    const pid = await writeProject();

    if (id) {
      const { error: delError } = await client
        .from("variants")
        .delete()
        .eq("project_id", id);
      if (delError) throw delError;
    }

    if (rows.length) {
      const withId = rows.map((v) => Object.assign({}, v, { project_id: pid }));
      let res = await client.from("variants").insert(withId);
      // Banco antigo sem a coluna `version`: salva sem ela em vez de falhar.
      const msg = (res.error && res.error.message) || "";
      if (res.error && /version/i.test(msg) && /column|schema cache|could not find/i.test(msg)) {
        const semVersion = withId.map((v) => {
          const c = Object.assign({}, v);
          delete c.version;
          return c;
        });
        res = await client.from("variants").insert(semVersion);
      }
      if (res.error) throw res.error;
    }
    return pid;
  }

  async function deleteProject(id) {
    if (demo) {
      demoSet(demoData().filter((p) => p.id !== id));
      return;
    }
    const { error } = await client.from("projects").delete().eq("id", id);
    if (error) throw error;
  }

  function mapEmail(user) {
    const value = String(user || "").trim();
    if (value.includes("@")) return value.toLowerCase();
    if (cfg.ADMIN_EMAIL) return String(cfg.ADMIN_EMAIL).trim().toLowerCase();
    return value.toLowerCase() + "@" + cfg.ADMIN_EMAIL_DOMAIN;
  }

  const emailHint =
    "O Supabase recusa e-mails de domínios que não existem (ex: downtoload.app). " +
    "Use um e-mail real (Gmail, Outlook…) ou crie o usuário em Authentication → Users.";

  async function signIn(user, password) {
    if (demo) {
      const raw = String(user || "").trim().toLowerCase();
      const okUser =
        raw === String(cfg.ADMIN_USER).toLowerCase() ||
        (!!cfg.ADMIN_EMAIL && raw === String(cfg.ADMIN_EMAIL).trim().toLowerCase());
      if (okUser && password === DEMO_PASSWORD) {
        sessionStorage.setItem(SESSION_KEY, "1");
        return { user: { email: mapEmail(user) } };
      }
      throw new Error("Usuário ou senha incorretos.");
    }

    const email = mapEmail(user);
    const res = await client.auth.signInWithPassword({ email, password });
    if (!res.error) return res.data.user;

    // Sem auto-signup: criar conta sozinho NÃO pode dar acesso ao painel.
    // Contas novas nascem em DTL Contributors e ficam pendentes até o dono aprovar.
    const msg = res.error.message || "";
    if (/invalid login|invalid credentials/i.test(msg)) {
      throw new Error("Usuário ou senha incorretos. Se você é contribuidor, entre em DTL Contributors.");
    }
    if (/invalid/i.test(msg)) throw new Error(emailHint);
    throw res.error;
  }

  function isAdminEmail(email) {
    if (demo) return true;
    const alvo = String(email || "").trim().toLowerCase();
    const lista = (cfg.ADMIN_EMAILS || []).slice();
    if (cfg.ADMIN_EMAIL) lista.push(cfg.ADMIN_EMAIL);
    return lista.some((e) => String(e).trim().toLowerCase() === alvo && alvo);
  }

  const CONTRIB_KEY = "downtoload.contributors.v1";
  const DEMO_CONTRIB_KEY = "downtoload.demo.contributor";

  function demoContributors() {
    try {
      return JSON.parse(localStorage.getItem(CONTRIB_KEY) || "[]");
    } catch (e) {
      return [];
    }
  }

  function demoSetContributors(list) {
    try {
      localStorage.setItem(CONTRIB_KEY, JSON.stringify(list));
    } catch (e) {}
  }

  async function createContributorRow(profile) {
    const nome = String(profile.name || "").trim();
    const email = String(profile.email || "").trim().toLowerCase();
    if (!nome) throw new Error("Informe seu nome (é o dono que vai aparecer nos seus apps).");
    if (!email) throw new Error("Informe seu e-mail.");

    if (demo) {
      const list = demoContributors();
      if (list.some((c) => c.email === email)) {
        throw new Error("Você já enviou um pedido com esse e-mail.");
      }
      const row = {
        id: "democ-" + Date.now(),
        user_id: "demo-contributor",
        email,
        name: nome,
        website: String(profile.website || "").trim(),
        about: String(profile.about || "").trim(),
        status: "approved",
        daily_limit: 3,
        created_at: new Date().toISOString()
      };
      demoSetContributors([row].concat(list));
      try {
        sessionStorage.setItem(DEMO_CONTRIB_KEY, email);
      } catch (e) {}
      return row;
    }

    const user = await currentUser();
    if (!user) {
      throw new Error("Entre com a sua conta primeiro (use o formulário de login desta página).");
    }
    const { data, error } = await client
      .from("contributors")
      .insert({
        user_id: user.id,
        email,
        name: nome,
        website: String(profile.website || "").trim(),
        about: String(profile.about || "").trim(),
        status: "approved",
        daily_limit: 3
      })
      .select("*")
      .single();
    if (error) {
      if (error.code === "23505" || /duplicate/i.test(error.message || "")) {
        throw new Error("Você já enviou um pedido com esse e-mail.");
      }
      throw new Error(
        error.message +
          " — se o banco ainda não tem a tabela `contributors`, rode supabase/contributors.sql no SQL Editor."
      );
    }
    return data;
  }

  async function signUpContributor(profile) {
    if (demo) return createContributorRow(profile);

    const email = String(profile.email || "").trim().toLowerCase();
    const senha = String(profile.password || "");
    if (senha.length < 6) throw new Error("A senha precisa de pelo menos 6 caracteres.");

    const { data, error } = await client.auth.signUp({
      email,
      password: senha,
      options: { data: { name: String(profile.name || "").trim() } }
    });
    if (error) {
      if (/already registered|already exists/i.test(error.message || "")) {
        throw new Error("Esse e-mail já tem conta. Use “Já tenho conta” acima para entrar.");
      }
      if (/invalid|not authorized|rate limit|sending/i.test(error.message || "")) {
        throw new Error(emailHint);
      }
      throw error;
    }
    if (!data.session) {
      throw new Error(
        'Conta criada, mas falta confirmar o e-mail. Depois de confirmar, entre acima e complete o pedido. ' +
          '(Para não precisar confirmar, desligue “Confirm email” em Authentication → Providers → Email.)'
      );
    }
    return createContributorRow(Object.assign({}, profile, { email }));
  }

  async function getMyContributor() {
    if (demo) {
      let email = null;
      try {
        email = sessionStorage.getItem(DEMO_CONTRIB_KEY);
      } catch (e) {}
      if (!email) return null;
      return demoContributors().find((c) => c.email === email) || null;
    }

    const user = await currentUser();
    if (!user) return null;

    const byId = await client.from("contributors").select("*").eq("user_id", user.id).maybeSingle();
    if (byId.data) return byId.data;

    const email = String(user.email || "").trim().toLowerCase();
    const byEmail = await client.from("contributors").select("*").eq("email", email).maybeSingle();
    if (byEmail.data && !byEmail.data.user_id) {
      const linked = await client
        .from("contributors")
        .update({ user_id: user.id })
        .eq("id", byEmail.data.id)
        .select("*")
        .maybeSingle();
      return linked.data || byEmail.data;
    }
    return byEmail.data || null;
  }

  async function listContributors() {
    if (demo) return demoContributors();
    const { data, error } = await client
      .from("contributors")
      .select("*")
      .order("created_at", { ascending: false });
    if (error) throw error;
    return data || [];
  }

  async function setContributorStatus(id, status, dailyLimit) {
    if (demo) {
      const list = demoContributors().map((c) =>
        c.id === id
          ? Object.assign({}, c, {
              status,
              daily_limit: dailyLimit == null ? c.daily_limit : dailyLimit
            })
          : c
      );
      demoSetContributors(list);
      return list.find((c) => c.id === id) || null;
    }
    const patch = { status };
    if (dailyLimit != null) patch.daily_limit = dailyLimit;
    const { data, error } = await client
      .from("contributors")
      .update(patch)
      .eq("id", id)
      .select("*")
      .maybeSingle();
    if (error) throw error;
    return data;
  }

  async function signOut() {
    if (demo) {
      sessionStorage.removeItem(SESSION_KEY);
      return;
    }
    await client.auth.signOut();
  }

  async function getSession() {
    if (demo) {
      return sessionStorage.getItem(SESSION_KEY)
        ? { user: { email: mapEmail(cfg.ADMIN_USER) } }
        : null;
    }
    const { data } = await client.auth.getSession();
    return data.session || null;
  }

  window.DL = {
    cfg,
    configured,
    demo,
    needsSetup: false,
    client,
    CATEGORIES,
    PLATFORMS,
    MAX_UPLOAD_BYTES,
    listProjects,
    saveProject,
    deleteProject,
    uploadIcon: uploadIcon,
  uploadFile,
    signIn,
    signOut,
    getSession,
    mapEmail,
    isAdminEmail,
    currentUser,
    signUpContributor,
    createContributorRow,
    getMyContributor,
    listContributors,
    setContributorStatus
  };
})();
