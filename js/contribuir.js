// ============================================================
//  Downtoload — DTL Contributors
//  Pedido (form) -> aprovação no painel -> página de publicação
// ============================================================
(function () {
  const { CATEGORIES, PLATFORMS } = window.DL;
  const I = window.DLI;

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

  const gateView = $("#gateView");
  const statusView = $("#statusView");
  const contribView = $("#contribView");
  const adminShortcut = $("#adminShortcut");
  const toasts = $("#toasts");

  const UTILITY_ICONS = ["search", "plus", "edit", "trash", "close", "check", "download", "star", "upload"];

  let me = null;
  let myProjects = [];
  let editingId = null;
  let pendingFile = null;
  let iconValue = "app";
  let incompleteMode = false;

  const esc = (value) =>
    String(value == null ? "" : value).replace(/[&<>"']/g, (c) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    }[c]));

  const isImg = (icon) => /^(https?:\/\/|data:image\/)/i.test(String(icon || ""));

  function toast(message, type = "") {
    const el = document.createElement("div");
    el.className = "toast " + type;
    el.textContent = message;
    toasts.appendChild(el);
    setTimeout(() => {
      el.style.opacity = "0";
      el.style.transition = "0.2s";
      setTimeout(() => el.remove(), 220);
    }, 3400);
  }

  function showError(el, message) {
    el.textContent = message || "";
    el.classList.toggle("show", !!message);
  }

  function platformOptions(selected) {
    return PLATFORMS.map(
      (p) =>
        `<option value="${esc(p.name)}" ${p.name === selected ? "selected" : ""}>${esc(p.name)}</option>`
    ).join("");
  }

  function formatBytes(bytes) {
    if (!bytes) return "";
    const units = ["B", "KB", "MB", "GB"];
    let value = bytes;
    let i = 0;
    while (value >= 1024 && i < units.length - 1) {
      value /= 1024;
      i++;
    }
    return `${value.toFixed(value >= 10 || i === 0 ? 0 : 1)} ${units[i]}`;
  }

  const PLATFORM_BY_EXT = {
    apk: "Android",
    apks: "Android",
    xapk: "Android",
    aab: "Android",
    exe: "Windows",
    msi: "Windows",
    dmg: "macOS",
    pkg: "macOS",
    appimage: "Linux",
    deb: "Linux",
    rpm: "Linux",
    ipa: "iOS"
  };

  const LABEL_BY_EXT = {
    apk: "APK",
    apks: "APK",
    xapk: "APK",
    aab: "Pacote AAB",
    exe: "Instalador",
    msi: "Instalador",
    dmg: "Instalador",
    pkg: "Instalador",
    appimage: "AppImage",
    deb: "Pacote DEB",
    rpm: "Pacote RPM",
    ipa: "IPA",
    zip: "Pacote ZIP",
    "7z": "Pacote 7z",
    rar: "Pacote RAR",
    tar: "Pacote TAR",
    gz: "Pacote GZ"
  };

  function extOf(name) {
    const match = String(name || "").toLowerCase().match(/\.([a-z0-9]+)$/);
    return match ? match[1] : "";
  }

  const dragIcon = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg>`;

  function compareVersions(a, b) {
    const pa = String(a || "").split(".").map((x) => parseInt(x, 10) || 0);
    const pb = String(b || "").split(".").map((x) => parseInt(x, 10) || 0);
    const n = Math.max(pa.length, pb.length);
    for (let i = 0; i < n; i++) {
      const d = (pa[i] || 0) - (pb[i] || 0);
      if (d) return d;
    }
    return 0;
  }

  function bumpVersion(v) {
    const parts = String(v || "1.0").split(".").map((x) => parseInt(x, 10));
    if (!parts.length || parts.some((x) => Number.isNaN(x))) return "1.1";
    parts[parts.length - 1]++;
    return parts.join(".");
  }

  function groupByVersion(project) {
    const map = new Map();
    (project.variants || []).forEach((v) => {
      const ver = String(v.version || "").trim() || String(project.version || "1.0");
      if (!map.has(ver)) map.set(ver, []);
      map.get(ver).push(v);
    });
    const groups = [...map.entries()].map(([version, variants]) => ({ version, variants }));
    groups.sort((a, b) => compareVersions(b.version, a.version));
    return groups;
  }

  function makeDraggable(block, handle) {
    const versionList = $("#versionList");
    handle.draggable = true;
    handle.addEventListener("dragstart", (e) => {
      block.classList.add("dragging");
      e.dataTransfer.effectAllowed = "move";
      try {
        e.dataTransfer.setData("text/plain", "");
      } catch (err) {}
    });
    handle.addEventListener("dragend", () => block.classList.remove("dragging"));
    block.addEventListener("dragover", (e) => {
      e.preventDefault();
      const dragging = versionList.querySelector(".dragging");
      if (!dragging || dragging === block) return;
      const after = [...versionList.querySelectorAll(".version-block:not(.dragging)")].find((el) => {
        const r = el.getBoundingClientRect();
        return e.clientY < r.top + r.height / 2;
      });
      if (after) versionList.insertBefore(dragging, after);
      else versionList.appendChild(dragging);
    });
  }

  function addVersion(versionText = "", variants = []) {
    const versionList = $("#versionList");
    const block = document.createElement("div");
    block.className = "version-block";
    block.innerHTML = `
      <div class="version-head">
        <span class="drag-handle" title="Arraste para reordenar">${dragIcon}</span>
        <label class="version-label">Versão <input class="input v-version" maxlength="20" placeholder="1.0" value="${esc(versionText)}"></label>
        <button type="button" class="btn ghost version-remove">Remover versão</button>
      </div>
      <div class="variant-list"></div>
      <button type="button" class="btn ghost add-variant-btn">+ Adicionar download</button>`;
    const list = block.querySelector(".variant-list");
    (variants.length ? variants : [{}]).forEach((v) => addVariant(v, list));
    block.querySelector(".add-variant-btn").addEventListener("click", () => addVariant({}, list));
    block.querySelector(".version-remove").addEventListener("click", () => {
      block.remove();
      if (!versionList.querySelector(".version-block")) addVersion("1.0");
    });
    makeDraggable(block, block.querySelector(".drag-handle"));
    versionList.appendChild(block);
  }

  function addVariant(variant = {}, listEl) {
    const row = document.createElement("div");
    row.className = "variant-row";
    row.innerHTML = `
      <select class="input v-platform">${platformOptions(variant.platform || "Android")}</select>
      <input class="input v-label" maxlength="80" placeholder="Rótulo (APK, instalador…)" value="${esc(variant.label || "")}">
      <div class="v-source">
        <input class="input v-url" placeholder="Link ou envie o arquivo…" value="${esc(variant.url || "")}">
        <label class="v-file" title="Enviar arquivo do PC (APK, ZIP, EXE, DMG…)">
          ${I.icons.upload}
          <input type="file" accept=".apk,.apks,.xapk,.aab,.exe,.msi,.zip,.7z,.rar,.dmg,.pkg,.appimage,.deb,.rpm,.ipa,.tar,.gz" hidden>
        </label>
      </div>
      <input class="input v-size" placeholder="Tamanho" value="${esc(variant.size || "")}">
      <button type="button" class="v-del" title="Remover">${I.icons.close}</button>
    `;

    const urlInput = row.querySelector(".v-url");
    const sizeInput = row.querySelector(".v-size");
    const labelInput = row.querySelector(".v-label");
    const platformSelect = row.querySelector(".v-platform");
    const fileLabel = row.querySelector(".v-file");
    const fileInput = row.querySelector("input[type=file]");

    fileInput.addEventListener("change", () => {
      const file = fileInput.files[0];
      if (!file) return;
      const maxBytes = window.DL.MAX_UPLOAD_BYTES || 50 * 1024 * 1024;
      if (file.size > maxBytes) {
        fileInput.value = "";
        toast(
          `"${file.name}" passa do limite de 50 MB. Suba o arquivo num link externo (GitHub Releases, Drive) e cole o link.`,
          "err"
        );
        return;
      }
      row._file = file;
      urlInput.value = file.name;
      sizeInput.value = formatBytes(file.size);
      fileLabel.classList.add("has-file");
      const ext = extOf(file.name);
      if (PLATFORM_BY_EXT[ext]) platformSelect.value = PLATFORM_BY_EXT[ext];
      if (!labelInput.value.trim() && LABEL_BY_EXT[ext]) labelInput.value = LABEL_BY_EXT[ext];
      toast(`Arquivo selecionado: ${file.name}`);
    });

    urlInput.addEventListener("input", () => {
      if (row._file) {
        row._file = null;
        fileLabel.classList.remove("has-file");
      }
    });

    row.querySelector(".v-del").addEventListener("click", () => row.remove());
    (listEl || $("#versionList")).appendChild(row);
  }

  function previewHtml(value) {
    if (isImg(value)) return `<img src="${esc(value)}" alt="">`;
    const svg = I.icon(value);
    if (svg) return svg;
    return `<span class="icon-fallback">${esc(value || "?")}</span>`;
  }

  function highlightIcon() {
    $$(".icon-pick", $("#iconPicker")).forEach((button) => {
      button.classList.toggle("active", button.dataset.icon === iconValue);
    });
  }

  function setIcon(value) {
    iconValue = value || "app";
    $("#iconPreview").innerHTML = previewHtml(iconValue);
    highlightIcon();
  }

  function renderIconPicker() {
    $("#iconPicker").innerHTML = Object.keys(I.icons)
      .filter((key) => !UTILITY_ICONS.includes(key))
      .map(
        (key) =>
          `<button type="button" class="icon-pick" data-icon="${key}" title="${key}" aria-label="Ícone ${key}">${I.icons[key]}</button>`
      )
      .join("");
    $("#iconPicker").addEventListener("click", (event) => {
      const button = event.target.closest("[data-icon]");
      if (!button) return;
      $("#iconUrl").value = "";
      setIcon(button.dataset.icon);
    });
  }

  function todayKeySP(date) {
    return new Intl.DateTimeFormat("en-CA", {
      timeZone: "America/Sao_Paulo",
      year: "numeric",
      month: "2-digit",
      day: "2-digit"
    }).format(date);
  }

  function mineFilter(project) {
    if (me.user_id && project.author_id) return project.author_id === me.user_id;
    return (
      String(project.owner || "").trim().toLowerCase() ===
      String(me.name || "").trim().toLowerCase()
    );
  }

  function todayCount() {
    const hoje = todayKeySP(new Date());
    return myProjects.filter((p) => p.created_at && todayKeySP(new Date(p.created_at)) === hoje).length;
  }

  function renderMyList() {
    const box = $("#myList");
    const hoje = todayCount();
    const limite = me.daily_limit == null ? 3 : me.daily_limit;
    $("#todayCounter").innerHTML =
      `Hoje: <b>${hoje} de ${limite}</b> publicações novas` +
      (hoje >= limite ? " — limite atingido, volte amanhã (editar as suas continua liberado)." : ".");

    if (!editingId) {
      $("#publishBtn").disabled = hoje >= limite;
      $("#publishBtn").textContent = hoje >= limite ? "Limite de hoje atingido" : "Publicar";
    }

    if (!myProjects.length) {
      box.innerHTML = `<div class="empty" style="padding:18px">
        <b>Nada publicado ainda</b>
        <p>Use o formulário acima para publicar o seu primeiro projeto.</p>
      </div>`;
      return;
    }

    box.innerHTML = myProjects
      .map((project) => {
        const count = (project.variants || []).length;
        return `<div class="admin-row" data-id="${esc(project.id)}">
          <div class="icon-tile small">${previewHtml(project.icon)}</div>
          <div class="ar-info">
            <b>${esc(project.name)} <span class="chip-version">v${esc(project.version || "1.0")}</span></b>
            <small>${esc(project.category || "Outros")} · por ${esc(project.owner || me.name)} · ${count} ${
          count === 1 ? "download" : "downloads"
        }</small>
          </div>
          <div class="ar-actions">
            <button class="mini-btn" data-edit title="Editar" aria-label="Editar">${I.icons.edit}</button>
            <button class="mini-btn del" data-del title="Excluir" aria-label="Excluir">${I.icons.trash}</button>
          </div>
        </div>`;
      })
      .join("");
  }

  function resetPublishForm() {
    editingId = null;
    pendingFile = null;
    $("#publishForm").reset();
    $("#versionList").innerHTML = "";
    $("#iconUrl").value = "";
    $("#iconFile").value = "";
    $("#categorySelect").value = "Apps";
    $("#pVersion").value = "1.0";
    setIcon("app");
    addVersion("1.0");
    $("#publishTitle").textContent = "Nova publicação";
    $("#publishBtn").textContent = "Publicar";
    $("#publishBtn").disabled = false;
    $("#cancelEditBtn").hidden = true;
    showError($("#publishError"), "");
  }

  function fillForEdit(project) {
    resetPublishForm();
    editingId = project.id;
    $("#pName").value = project.name || "";
    $("#pVersion").value = project.version || "";
    $("#pBio").value = project.bio || "";
    $("#pDesc").value = project.description || "";
    $("#pNotes").value = project.notes || "";
    $("#categorySelect").value = project.category || "Outros";
    if (isImg(project.icon) && !String(project.icon).startsWith("data:")) {
      $("#iconUrl").value = project.icon;
    }
    setIcon(project.icon || "app");
    $("#versionList").innerHTML = "";
    const groups = groupByVersion(project);
    if (groups.length) groups.forEach((g) => addVersion(g.version, g.variants));
    else addVersion(project.version || "1.0");
    $("#publishTitle").textContent = "Editar publicação";
    $("#publishBtn").textContent = "Salvar alterações";
    $("#publishBtn").disabled = false;
    $("#cancelEditBtn").hidden = false;
    $("#pName").scrollIntoView({ behavior: "smooth", block: "start" });
    setTimeout(() => $("#pName").focus(), 350);
  }

  async function refreshView() {
    gateView.hidden = true;
    statusView.hidden = true;
    contribView.hidden = true;
    adminShortcut.hidden = true;
    incompleteMode = false;
    $("#applyLogout").hidden = true;
    $("#loginCardWrap").hidden = false;
    $("#applyPasswordWrap").hidden = false;
    $("#applyTitle").textContent = "Quero ser contribuidor";
    $("#applySub").textContent =
      "Preencha e envie. Seu pedido vai para o painel do dono; você só começa a publicar depois da aprovação.";

    const session = await window.DL.getSession();
    if (!session) {
      gateView.hidden = false;
      return;
    }

    if (window.DL.isAdminEmail(session.user && session.user.email)) {
      adminShortcut.hidden = false;
      return;
    }

    me = await window.DL.getMyContributor().catch(() => null);

    if (!me) {
      // logado, mas o pedido ainda não foi enviado (ex.: confirmou o e-mail agora)
      incompleteMode = true;
      gateView.hidden = false;
      $("#loginCardWrap").hidden = true;
      $("#applyPasswordWrap").hidden = true;
      $("#applyLogout").hidden = false;
      $("#applyTitle").textContent = "Complete seu pedido";
      $("#applySub").textContent =
        "Sua conta já existe — só faltam nome e o que você pretende publicar.";
      $("#applyEmail").value = (session.user && session.user.email) || "";
      return;
    }

    if (me.status === "pending" || me.status === "rejected") {
      statusView.hidden = false;
      $("#statusTitle").textContent =
        me.status === "pending" ? "Pedido em análise" : "Pedido recusado";
      $("#statusText").textContent =
        me.status === "pending"
          ? `Oi, ${me.name}! Seu pedido está esperando a aprovação do dono do Downtoload. Quando for aprovado, esta página vira sua área de publicação.`
          : `Oi, ${me.name}. Seu pedido foi recusado desta vez. Se acha que foi um engano, fale com o dono do site.`;
      return;
    }

    // aprovado
    contribView.hidden = false;
    $("#helloName").textContent = `Olá, ${me.name}`;
    $("#ownerDisplay").value = me.name;
    try {
      const all = await window.DL.listProjects();
      myProjects = all.filter(mineFilter);
    } catch (error) {
      console.error(error);
      myProjects = [];
      toast("Erro ao carregar suas publicações.", "err");
    }
    renderMyList();
  }

  /* ---------------- eventos ---------------- */

  $$(".logout-btn").forEach((btn) =>
    btn.addEventListener("click", async () => {
      await window.DL.signOut();
      me = null;
      myProjects = [];
      editingId = null;
      await refreshView();
    })
  );

  $("#loginForm").addEventListener("submit", async (event) => {
    event.preventDefault();
    const btn = $("#loginBtn");
    btn.disabled = true;
    btn.textContent = "Entrando…";
    showError($("#loginError"), "");
    try {
      await window.DL.signIn($("#loginEmail").value, $("#loginPass").value);
      $("#loginForm").reset();
      await refreshView();
    } catch (error) {
      showError($("#loginError"), error.message || "Não foi possível entrar.");
    } finally {
      btn.disabled = false;
      btn.textContent = "Entrar";
    }
  });

  $("#applyForm").addEventListener("submit", async (event) => {
    event.preventDefault();
    const btn = $("#applyBtn");
    showError($("#applyError"), "");
    if (!$("#applyRules").checked) {
      showError($("#applyError"), "Marque o aceite das regras para enviar o pedido.");
      return;
    }
    const profile = {
      name: $("#applyName").value.trim(),
      email: $("#applyEmail").value.trim(),
      password: $("#applyPass").value,
      website: $("#applyWebsite").value.trim(),
      about: $("#applyAbout").value.trim()
    };
    if (!profile.name || !profile.email || !profile.about) {
      showError($("#applyError"), "Preencha nome, e-mail e o que você pretende publicar.");
      return;
    }

    btn.disabled = true;
    btn.textContent = "Enviando…";
    try {
      if (incompleteMode) {
        await window.DL.createContributorRow(profile);
        toast("Conta aprovada! Já pode publicar.", "ok");
      } else {
        await window.DL.signUpContributor(profile);
        toast("Conta aprovada! Já pode publicar.", "ok");
      }
      $("#applyForm").reset();
      await refreshView();
    } catch (error) {
      showError($("#applyError"), error.message || "Não foi possível enviar.");
    } finally {
      btn.disabled = false;
      btn.textContent = "Enviar pedido";
    }
  });

  $("#addVersion").addEventListener("click", () => {
    const blocks = $$(".version-block", $("#versionList"));
    const last = blocks[blocks.length - 1];
    addVersion(last ? bumpVersion(last.querySelector(".v-version").value) : "1.0");
  });

  $("#iconUrl").addEventListener("input", () => {
    const value = $("#iconUrl").value.trim();
    if (value) setIcon(value);
  });

  $("#iconFile").addEventListener("change", () => {
    const file = $("#iconFile").files[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      toast("Imagem muito grande (máximo 2 MB).", "err");
      $("#iconFile").value = "";
      return;
    }
    pendingFile = file;
    const reader = new FileReader();
    reader.onload = () => {
      iconValue = reader.result;
      $("#iconPreview").innerHTML = previewHtml(iconValue);
      highlightIcon();
    };
    reader.readAsDataURL(file);
  });

  $("#cancelEditBtn").addEventListener("click", () => {
    resetPublishForm();
    renderMyList();
  });

  $("#myList").addEventListener("click", async (event) => {
    const row = event.target.closest(".admin-row");
    if (!row) return;
    const project = myProjects.find((p) => p.id === row.dataset.id);
    if (!project) return;
    if (event.target.closest("[data-edit]")) {
      fillForEdit(project);
    } else if (event.target.closest("[data-del]")) {
      if (!confirm(`Excluir "${project.name}"? Essa ação não pode ser desfeita.`)) return;
      try {
        await window.DL.deleteProject(project.id);
        toast("Publicação excluída.", "ok");
        if (editingId === project.id) resetPublishForm();
        await refreshView();
      } catch (error) {
        toast(error.message || "Erro ao excluir.", "err");
      }
    }
  });

  $("#publishForm").addEventListener("submit", async (event) => {
    event.preventDefault();
    const saveBtn = $("#publishBtn");
    showError($("#publishError"), "");
    saveBtn.disabled = true;
    saveBtn.textContent = "Publicando…";

    try {
      if (window.DL.needsSetup) {
        throw new Error("O banco ainda não foi criado. Rode supabase/contributors.sql no SQL Editor do Supabase.");
      }

      const variants = [];
      let newest = "";
      for (const block of $$(".version-block", $("#versionList"))) {
        const ver =
          block.querySelector(".v-version").value.trim().slice(0, 20) ||
          $("#pVersion").value.trim() ||
          "1.0";
        if (!newest || compareVersions(ver, newest) > 0) newest = ver;
        for (const row of $$(".variant-row", block)) {
          const urlValue = row.querySelector(".v-url").value.trim();
          const file = row._file;
          if (!urlValue && !file) continue;
          if (file) saveBtn.textContent = `Enviando ${file.name}…`;
          variants.push({
            version: ver,
            platform: row.querySelector(".v-platform").value,
            label: row.querySelector(".v-label").value.trim(),
            url: file ? await window.DL.uploadFile(file) : urlValue,
            size: row.querySelector(".v-size").value.trim() || (file ? formatBytes(file.size) : "")
          });
        }
      }

      if (!variants.length) {
        throw new Error("Adicione pelo menos um download (arquivo ou link).");
      }
      if (!$("#pName").value.trim() || !$("#pBio").value.trim()) {
        throw new Error("Preencha o nome e a bio do projeto.");
      }

      let icon = iconValue;
      if (pendingFile) {
        saveBtn.textContent = "Enviando ícone…";
        icon = await window.DL.uploadIcon(pendingFile);
      }

      const wasEditing = !!editingId;
      await window.DL.saveProject(
        {
          name: $("#pName").value.trim(),
          version: newest || $("#pVersion").value.trim() || "1.0",
          bio: $("#pBio").value.trim(),
          description: $("#pDesc").value.trim(),
          notes: $("#pNotes").value.trim(),
          category: $("#categorySelect").value,
          owner: me.name,
          featured: false,
          icon: icon || "app",
          author_id: me.user_id || undefined
        },
        variants,
        editingId
      );

      toast(wasEditing ? "Publicação atualizada!" : "Publicado no catálogo!", "ok");
      resetPublishForm();
      await refreshView();
    } catch (error) {
      console.error(error);
      showError(
        $("#publishError"),
        /limite diário/i.test(error.message || "")
          ? error.message
          : error.message || "Erro ao publicar."
      );
    } finally {
      saveBtn.disabled = false;
      if (!editingId) saveBtn.textContent = "Publicar";
    }
  });

  /* ---------------- início ---------------- */

  $("#categorySelect").innerHTML = CATEGORIES.map(
    (c) => `<option value="${esc(c)}">${esc(c)}</option>`
  ).join("");
  renderIconPicker();
  resetPublishForm();
  refreshView();
})();
