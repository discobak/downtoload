// Camada de dados: Supabase quando configurado, localStorage no modo demo.
(function () {
  const cfg = Object.assign(
    {
      SUPABASE_URL: "",
      SUPABASE_ANON_KEY: "",
      ADMIN_USER: "nonicon",
      ADMIN_EMAIL_DOMAIN: "downtoload.app",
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

  const CATEGORIES = ["Apps", "Jogos", "Ferramentas", "Design", "Mídia", "Outros"];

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
    const path = `icons/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;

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

    const safeName = String(file.name || "arquivo")
      .normalize("NFKD")
      .replace(/[^\w.-]+/g, "-")
      .slice(-70);
    const path = `files/${Date.now()}-${Math.random().toString(36).slice(2, 8)}-${safeName}`;

    const { error } = await client.storage.from("files").upload(path, file, {
      cacheControl: "31536000",
      upsert: false,
      contentType: file.type || "application/octet-stream"
    });
    if (error) throw error;

    return client.storage.from("files").getPublicUrl(path).data.publicUrl;
  }

  function cleanVariants(variants) {
    return (variants || [])
      .filter((v) => v.url && String(v.url).trim())
      .map((v, i) => ({
        platform: v.platform || "Outros",
        label: v.label || "",
        url: String(v.url).trim(),
        size: v.size || "",
        sort_order: i
      }));
  }

  async function saveProject(project, variants, id) {
    const payload = {
      name: project.name,
      bio: project.bio,
      description: project.description || "",
      notes: project.notes || "",
      icon: project.icon || "app",
      version: project.version || "1.0",
      category: project.category || "Outros",
      featured: !!project.featured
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

    let pid = id;
    if (id) {
      const { error } = await client.from("projects").update(payload).eq("id", id);
      if (error) throw error;

      const { error: delError } = await client
        .from("variants")
        .delete()
        .eq("project_id", id);
      if (delError) throw delError;
    } else {
      const { data, error } = await client
        .from("projects")
        .insert(payload)
        .select("id")
        .single();
      if (error) throw error;
      pid = data.id;
    }

    if (rows.length) {
      const withId = rows.map((v) => Object.assign({}, v, { project_id: pid }));
      const { error } = await client.from("variants").insert(withId);
      if (error) throw error;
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
    return value.includes("@") ? value : value + "@" + cfg.ADMIN_EMAIL_DOMAIN;
  }

  async function signIn(user, password) {
    if (demo) {
      const okUser =
        String(user || "").trim().toLowerCase() === String(cfg.ADMIN_USER).toLowerCase();
      if (okUser && password === DEMO_PASSWORD) {
        sessionStorage.setItem(SESSION_KEY, "1");
        return { user: { email: mapEmail(user) } };
      }
      throw new Error("Usuário ou senha incorretos.");
    }

    const email = mapEmail(user);
    const first = await client.auth.signInWithPassword({ email, password });
    if (!first.error) return first.data.user;

    if (!/invalid login/i.test(first.error.message || "")) throw first.error;

    // Primeiro acesso: tenta criar o usuário admin automaticamente.
    const signup = await client.auth.signUp({ email, password });
    if (signup.error) {
      if (/already registered/i.test(signup.error.message || "")) {
        throw new Error("Usuário ou senha incorretos.");
      }
      throw signup.error;
    }
    if (!signup.data.session) {
      throw new Error(
        'Conta criada, mas falta confirmar o e-mail. Desative "Confirm email" em Authentication → Providers → Email ou confirme o usuário no painel do Supabase.'
      );
    }
    return signup.data.session.user;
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
    listProjects,
    saveProject,
    deleteProject,
    uploadIcon: uploadIcon,
  uploadFile,
    signIn,
    signOut,
    getSession,
    mapEmail
  };
})();
