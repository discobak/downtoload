// ============================================================
//  Downtoload — painel do dono
// ============================================================
(function () {
  const { CATEGORIES, PLATFORMS } = window.DL;
  const I = window.DLI;

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

  const loginView = $("#loginView");
  const dashView = $("#dashView");
  const loginForm = $("#loginForm");
  const loginError = $("#loginError");
  const loginBtn = $("#loginBtn");
  const adminList = $("#adminList");
  const editorOverlay = $("#editorOverlay");
  const projectForm = $("#projectForm");
  const versionList = $("#versionList");
  const iconPreview = $("#iconPreview");
  const iconUrl = $("#iconUrl");
  const iconFile = $("#iconFile");
  const iconPicker = $("#iconPicker");
  const toasts = $("#toasts");
  const fields = projectForm.elements;
  const ownerType = $("#ownerType");
  const ownerCustomField = $("#ownerCustomField");
  const ownerInput = $("#pOwner");

  function syncOwnerField() {
    ownerCustomField.hidden = ownerType.value !== "custom";
    if (ownerCustomField.hidden) ownerInput.value = "";
  }

  ownerType.addEventListener("change", syncOwnerField);

  const UTILITY_ICONS = ["search", "plus", "edit", "trash", "close", "check", "download", "star", "upload"];

  let projects = [];
  let editingId = null;
  let pendingFile = null;
  let iconValue = "app";

  const esc = (value) =>
    String(value == null ? "" : value).replace(/[&<>"']/g, (c) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    }[c]));

  const hue = (text) => {
    let h = 0;
    const s = String(text || "x");
    for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 360;
    return h;
  };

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
          `"${file.name}" tem ${formatBytes(file.size)} e passa do limite de 50 MB do Supabase. ` +
            "Suba o arquivo no GitHub Releases (ou Drive) e cole o link no campo ao lado.",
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
      if (!labelInput.value.trim() && LABEL_BY_EXT[ext]) {
        labelInput.value = LABEL_BY_EXT[ext];
      }

      toast(`Arquivo selecionado: ${file.name}`);
    });

    urlInput.addEventListener("input", () => {
      if (row._file) {
        row._file = null;
        fileLabel.classList.remove("has-file");
      }
    });

    row.querySelector(".v-del").addEventListener("click", () => row.remove());
    (listEl || versionList).appendChild(row);
  }

  function previewHtml(value) {
    if (isImg(value)) return `<img src="${esc(value)}" alt="">`;
    const svg = I.icon(value);
    if (svg) return svg;
    return `<span class="icon-fallback">${esc(value || "?")}</span>`;
  }

  function highlightIcon() {
    $$(".icon-pick", iconPicker).forEach((button) => {
      button.classList.toggle("active", button.dataset.icon === iconValue);
    });
  }

  function setIcon(value) {
    iconValue = value || "app";
    iconPreview.innerHTML = previewHtml(iconValue);
    highlightIcon();
  }

  function renderIconPicker() {
    iconPicker.innerHTML = Object.keys(I.icons)
      .filter((key) => !UTILITY_ICONS.includes(key))
      .map(
        (key) =>
          `<button type="button" class="icon-pick" data-icon="${key}" title="${key}" aria-label="Ícone ${key}">${I.icons[key]}</button>`
      )
      .join("");

    iconPicker.addEventListener("click", (event) => {
      const button = event.target.closest("[data-icon]");
      if (!button) return;
      iconUrl.value = "";
      setIcon(button.dataset.icon);
    });
  }

  function openEditor(project) {
    editingId = project ? project.id : null;
    pendingFile = null;
    $("#editorTitle").textContent = project ? "Editar projeto" : "Novo projeto";

    projectForm.reset();
    versionList.innerHTML = "";
    iconUrl.value = "";
    ownerType.value = "discobak";
    ownerInput.value = "";
    syncOwnerField();
    setIcon("app");

    if (project) {
      fields["name"].value = project.name || "";
      fields["version"].value = project.version || "";
      fields["bio"].value = project.bio || "";
      fields["description"].value = project.description || "";
      fields["notes"].value = project.notes || "";
      fields["category"].value = project.category || "Outros";
      fields["featured"].checked = !!project.featured;

      const dono = String(project.owner || "").trim();
      if (dono && dono.toLowerCase() !== "discobak") {
        ownerType.value = "custom";
        ownerCustomField.hidden = false;
        ownerInput.value = dono;
      } else {
        ownerType.value = "discobak";
        syncOwnerField();
      }

      if (isImg(project.icon)) {
        iconUrl.value = String(project.icon).startsWith("data:") ? "" : project.icon;
      }
      setIcon(project.icon || "app");

      const groups = groupByVersion(project);
      if (groups.length) groups.forEach((g) => addVersion(g.version, g.variants));
      else addVersion(project.version || "1.0");
    } else {
      fields["category"].value = "Apps";
      fields["version"].value = "1.0";
      addVersion("1.0");
    }

    editorOverlay.classList.add("open");
    document.body.style.overflow = "hidden";
    setTimeout(() => fields["name"].focus(), 60);
  }

  function closeEditor() {
    editorOverlay.classList.remove("open");
    document.body.style.overflow = "";
    pendingFile = null;
  }

  function renderList() {
    const totalVariants = projects.reduce((n, p) => n + (p.variants || []).length, 0);
    $("#dashProjects").textContent = projects.length;
    $("#dashVariants").textContent = totalVariants;
    $("#dashFeatured").textContent = projects.filter((p) => p.featured).length;

    if (!projects.length) {
      adminList.innerHTML = `<div class="empty">
        <div class="big">${I.icons.package}</div>
        <b>Nenhum projeto ainda</b>
        <p>Clique em “+ Novo projeto” para começar.</p>
      </div>`;
      return;
    }

    adminList.innerHTML = projects
      .map((project) => {
        const count = (project.variants || []).length;
        const plats = [...new Set((project.variants || []).map((v) => v.platform))].join(", ");
        return `<div class="admin-row" data-id="${esc(project.id)}">
          <div class="icon-tile small" style="--h:${hue(project.name)}">${previewHtml(project.icon)}</div>
          <div class="ar-info">
            <b>${esc(project.name)}
              <span class="chip-version">v${esc(project.version || "1.0")}</span>
              ${project.featured ? '<span class="chip-free">DESTAQUE</span>' : ""}
            </b>
            <small>${esc(project.category || "Outros")} · por ${esc(project.owner || "Discobak")} · ${count} ${
          count === 1 ? "variante" : "variantes"
        }${plats ? " · " + esc(plats) : ""}</small>
          </div>
          <div class="ar-actions">
            <button class="mini-btn" data-edit title="Editar" aria-label="Editar">${I.icons.edit}</button>
            <button class="mini-btn del" data-del title="Excluir" aria-label="Excluir">${I.icons.trash}</button>
          </div>
        </div>`;
      })
      .join("");
  }

  async function refresh() {
    try {
      projects = await window.DL.listProjects();
    } catch (error) {
      console.error(error);
      toast("Erro ao carregar os projetos.", "err");
      projects = [];
    }
    renderList();
  }

  function renderContributors(list) {
    const box = $("#contributorList");
    const pendentes = list.filter((c) => c.status === "pending").length;
    const badge = $("#pendingBadge");
    badge.hidden = !pendentes;
    badge.textContent = pendentes;

    if (!list.length) {
      box.innerHTML = `<div class="empty" style="padding:18px">
        <b>Ninguém por aqui ainda</b>
        <p>Quando alguém se candidatar em DTL Contributors, a conta aparece aqui (aprovada automaticamente).</p>
      </div>`;
      return;
    }

    box.innerHTML = list
      .map((c) => {
        const data = c.created_at ? new Date(c.created_at).toLocaleDateString("pt-BR") : "";
        const statusChip =
          c.status === "approved"
            ? '<span class="chip-free">APROVADO · ' + esc(c.daily_limit) + '/DIA</span>'
            : c.status === "rejected"
              ? '<span class="chip-version">RECUSADO</span>'
              : '<span class="chip-version">PENDENTE</span>';
        return `<div class="contributor-row" data-id="${esc(c.id)}">
          <div class="ar-info">
            <b>${esc(c.name)} ${statusChip}</b>
            <small>${esc(c.email)}${data ? " · " + esc(data) : ""}${
          c.website ? ' · <a href="' + esc(c.website) + '" target="_blank" rel="noopener" style="color:var(--accent)">' + esc(c.website) + "</a>" : ""
        }</small>
            ${c.about ? `<small style="display:block;margin-top:2px">${esc(c.about)}</small>` : ""}
          </div>
          <div class="contrib-row-actions">
            ${
              c.status !== "approved"
                ? `<button class="mini-btn" type="button" data-approve>Aprovar</button>`
                : ""
            }
            ${
              c.status !== "rejected"
                ? `<button class="mini-btn danger" type="button" data-reject>Recusar</button>`
                : ""
            }
          </div>
        </div>`;
      })
      .join("");
  }

  async function refreshContributors() {
    try {
      renderContributors(await window.DL.listContributors());
    } catch (error) {
      console.error(error);
      $("#contributorList").innerHTML = `<div class="empty" style="padding:18px">
        <b>Não carregou</b>
        <p>Rode supabase/contributors.sql no SQL Editor do Supabase e recarregue.</p>
      </div>`;
      $("#pendingBadge").hidden = true;
    }
  }

  async function showApp() {
    const session = await window.DL.getSession();
    const isTop = session && window.DL.isAdminEmail(session.user && session.user.email);
    if (isTop) {
      $("#notAdminNote").hidden = true;
      loginView.hidden = true;
      dashView.hidden = false;
      await refresh();
      await refreshContributors();
    } else {
      loginView.hidden = false;
      dashView.hidden = true;
      $("#notAdminNote").hidden = !session;
      $("#demoNote").hidden = !window.DL.demo || !!session;
    }
  }

  async function removeProject(project) {
    const ok = confirm(`Excluir "${project.name}"? Essa ação não pode ser desfeita.`);
    if (!ok) return;
    try {
      await window.DL.deleteProject(project.id);
      toast("Projeto excluído.", "ok");
      await refresh();
    } catch (error) {
      console.error(error);
      toast(error.message || "Erro ao excluir.", "err");
    }
  }

  /* ---------- eventos ---------- */

  loginForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    loginError.classList.remove("show");
    loginBtn.disabled = true;
    loginBtn.textContent = "Entrando…";

    try {
      await window.DL.signIn(loginForm.user.value, loginForm.pass.value);
      loginForm.reset();
      await showApp();
    } catch (error) {
      console.error(error);
      loginError.textContent = error.message || "Não foi possível entrar.";
      loginError.classList.add("show");
    } finally {
      loginBtn.disabled = false;
      loginBtn.textContent = "Entrar";
    }
  });

  $("#logoutBtn").addEventListener("click", async () => {
    await window.DL.signOut();
    projects = [];
    await showApp();
  });

  $("#notAdminLogout").addEventListener("click", async () => {
    await window.DL.signOut();
    await showApp();
  });

  $("#contributorList").addEventListener("click", async (event) => {
    const row = event.target.closest(".contributor-row");
    if (!row) return;
    const id = row.dataset.id;

    try {
      if (event.target.closest("[data-approve]")) {
        const limiteTxt = prompt("Quantas publicações novas por dia?", "3");
        if (limiteTxt === null) return;
        const limite = Math.max(0, parseInt(limiteTxt, 10) || 0);
        await window.DL.setContributorStatus(id, "approved", limite);
        toast("Contribuidor aprovado. Ele já pode publicar em DTL Contributors.", "ok");
      } else if (event.target.closest("[data-reject]")) {
        if (!confirm("Recusar este contribuidor? Ele não vai conseguir publicar.")) return;
        await window.DL.setContributorStatus(id, "rejected", 0);
        toast("Contribuidor recusado.");
      } else {
        return;
      }
      await refreshContributors();
    } catch (error) {
      console.error(error);
      toast(error.message || "Erro ao salvar.", "err");
    }
  });

  $("#newBtn").addEventListener("click", () => openEditor(null));

  adminList.addEventListener("click", (event) => {
    const row = event.target.closest(".admin-row");
    if (!row) return;
    const project = projects.find((p) => p.id === row.dataset.id);
    if (!project) return;
    if (event.target.closest("[data-edit]")) openEditor(project);
    if (event.target.closest("[data-del]")) removeProject(project);
  });

  $("#addVersion").addEventListener("click", () => {
    const blocks = $$(".version-block", versionList);
    const last = blocks[blocks.length - 1];
    addVersion(last ? bumpVersion(last.querySelector(".v-version").value) : "1.0");
  });

  iconUrl.addEventListener("input", () => {
    const value = iconUrl.value.trim();
    if (value) setIcon(value);
  });

  iconFile.addEventListener("change", () => {
    const file = iconFile.files[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      toast("Imagem muito grande (máximo 2 MB).", "err");
      iconFile.value = "";
      return;
    }
    pendingFile = file;
    const reader = new FileReader();
    reader.onload = () => {
      iconValue = reader.result;
      iconPreview.innerHTML = previewHtml(iconValue);
      highlightIcon();
    };
    reader.readAsDataURL(file);
  });

  editorOverlay.addEventListener("click", (event) => {
    if (event.target === editorOverlay || event.target.closest("[data-close]")) {
      closeEditor();
    }
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && editorOverlay.classList.contains("open")) closeEditor();
  });

  projectForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const saveBtn = $("#saveBtn");
    saveBtn.disabled = true;
    saveBtn.textContent = "Salvando…";

    try {
      if (window.DL.needsSetup) {
        throw new Error(
          "O banco ainda não foi criado. Rode o supabase/schema.sql no SQL Editor do Supabase e tente de novo."
        );
      }

      const blocks = $$(".version-block", versionList);
      const variants = [];
      let newest = "";

      for (const block of blocks) {
        const ver =
          block.querySelector(".v-version").value.trim().slice(0, 20) ||
          fields["version"].value.trim() ||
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
            size:
              row.querySelector(".v-size").value.trim() || (file ? formatBytes(file.size) : "")
          });
        }
      }

      if (!variants.length) {
        throw new Error("Adicione pelo menos uma variante com arquivo ou link de download.");
      }

      if (!fields["name"].value.trim() || !fields["bio"].value.trim()) {
        throw new Error("Preencha o nome e a bio do projeto.");
      }

      let owner = "Discobak";
      if (ownerType.value === "custom") {
        owner = ownerInput.value.trim();
        if (!owner) {
          throw new Error("Informe o nome do dono do projeto ou volte para “Discobak”.");
        }
      }

      let icon = iconValue;
      if (pendingFile) {
        saveBtn.textContent = "Enviando ícone…";
        icon = await window.DL.uploadIcon(pendingFile);
      }
      if (!icon) icon = "app";

      const project = {
        name: fields["name"].value.trim(),
        version: newest || fields["version"].value.trim() || "1.0",
        bio: fields["bio"].value.trim(),
        description: fields["description"].value.trim(),
        notes: fields["notes"].value.trim(),
        category: fields["category"].value,
        owner,
        featured: fields["featured"].checked,
        icon
      };

      await window.DL.saveProject(project, variants, editingId);
      toast(editingId ? "Projeto atualizado!" : "Projeto publicado!", "ok");
      closeEditor();
      await refresh();
    } catch (error) {
      console.error(error);
      toast(error.message || "Erro ao salvar o projeto.", "err");
    } finally {
      saveBtn.disabled = false;
      saveBtn.textContent = "Salvar projeto";
    }
  });

  /* ---------- init ---------- */

  $("#categorySelect").innerHTML = CATEGORIES.map((c) => `<option>${c}</option>`).join("");
  renderIconPicker();
  showApp();
})();
