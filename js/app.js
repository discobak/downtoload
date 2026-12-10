// ============================================================
//  Downtoload — catálogo
// ============================================================
(function () {
  const { CATEGORIES } = window.DL;
  const I = window.DLI;

  let projects = [];
  let query = "";
  let category = "Todos";

  const grid = document.getElementById("grid");
  const catbar = document.getElementById("catbar");
  const search = document.getElementById("searchInput");
  const resultInfo = document.getElementById("resultInfo");
  const overlay = document.getElementById("overlay");
  const modal = document.getElementById("modal");
  const toasts = document.getElementById("toasts");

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

  function iconInner(icon) {
    if (isImg(icon)) return `<img src="${esc(icon)}" alt="" loading="lazy">`;
    const svg = I.icon(icon);
    if (svg) return svg;
    return `<span class="icon-fallback">${esc(icon || "?")}</span>`;
  }

  function iconHtml(project, cls = "") {
    return `<div class="icon-tile ${cls}" style="--h:${hue(project.name)}">${iconInner(
      project.icon
    )}</div>`;
  }

  const dlIcon = () =>
    `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12"/><path d="m7 11 5 5 5-5"/><path d="M5 21h14"/></svg>`;

  const star = () => `<span class="star-ico">${I.icons.star}</span> `;

  const platformsOf = (project) =>
    [...new Set((project.variants || []).map((v) => v.platform).filter(Boolean))];

  const ownerOf = (project) => String(project.owner || "").trim() || "Discobak";

  function card(project) {
    const plats = platformsOf(project);
    const first = (project.variants || [])[0];
    return `<article class="card ${project.featured ? "featured" : ""}" data-id="${esc(
      project.id
    )}" tabindex="0" role="button" aria-label="Ver detalhes de ${esc(project.name)}">
      <div class="card-top">
        ${iconHtml(project)}
        <div class="card-meta">
          <span class="chip-version">v${esc(project.version || "1.0")}</span>
          <span class="chip-free">GRÁTIS</span>
        </div>
      </div>
      <h3 class="card-name">${project.featured ? star() : ""}${esc(project.name)}</h3>
      <p class="card-bio">${esc(project.bio || "")}</p>
      <div class="card-plats">${plats
        .slice(0, 4)
        .map((p) => `<span class="plat">${I.platform(p)} ${esc(p)}</span>`)
        .join("")}</div>
      <p class="card-owner">por <b>${esc(ownerOf(project))}</b></p>
      <div class="card-foot">
        ${
          first
            ? `<button class="btn-dl" data-download="${esc(first.url)}">${dlIcon()} Baixar</button>`
            : `<button class="btn-dl soon">Em breve</button>`
        }
      </div>
    </article>`;
  }

  function render() {
    const q = query.trim().toLowerCase();
    const list = projects.filter((project) => {
      if (category !== "Todos" && project.category !== category) return false;
      if (!q) return true;
      const hay = [
        project.name,
        project.bio,
        project.description,
        project.notes,
        project.category,
        ownerOf(project),
        ...(project.variants || []).map((v) => `${v.platform} ${v.label}`)
      ]
        .join(" ")
        .toLowerCase();
      return hay.includes(q);
    });

    if (!list.length) {
      grid.innerHTML = `<div class="empty">
        <div class="big">${I.icons.search}</div>
        <b>Nada por aqui</b>
        <p>${
          projects.length
            ? "Tente outra busca ou categoria."
            : "O catálogo está vazio. Entre no painel para adicionar o primeiro projeto."
        }</p>
      </div>`;
    } else {
      grid.innerHTML = list.map(card).join("");
    }

    resultInfo.textContent = `${list.length} ${
      list.length === 1 ? "projeto" : "projetos"
    }${category !== "Todos" ? " · " + category : ""}`;
  }

  function renderCategories() {
    const cats = ["Todos", ...CATEGORIES];
    const counts = { Todos: projects.length };
    projects.forEach((p) => {
      if (p.category) counts[p.category] = (counts[p.category] || 0) + 1;
    });
    catbar.innerHTML = cats
      .map(
        (c) =>
          `<button class="chip-filter ${c === category ? "active" : ""}" data-cat="${c}">${c}<span class="cat-count">${counts[c] || 0}</span></button>`
      )
      .join("");
  }

  function openProject(id) {
    const project = projects.find((p) => p.id === id);
    if (!project) return;

    const variants = project.variants || [];

    modal.innerHTML = `
      <div class="modal-head">
        ${iconHtml(project)}
        <div class="modal-title">
          <h2>${project.featured ? star() : ""}${esc(project.name)}</h2>
          <div class="sub">
            <span class="chip-version">v${esc(project.version || "1.0")}</span>
            <span class="chip-free">GRÁTIS</span>
            <span style="font-family:var(--mono);font-size:10px;letter-spacing:.08em;text-transform:uppercase;color:var(--ink-3)">${esc(
              project.category || "Outros"
            )}</span>
          </div>
        </div>
        <button class="modal-close" data-close aria-label="Fechar">${I.icons.close}</button>
      </div>
      <p class="modal-owner">Dono do projeto: <b>${esc(ownerOf(project))}</b></p>
      <p class="modal-desc">${esc(project.description || project.bio || "Sem descrição.")}</p>
      ${
        project.notes
          ? `<div class="modal-section-title">Como usar</div>
             <div class="modal-notes">${esc(project.notes)}</div>`
          : ""
      }
      <div class="modal-section-title">Baixar para</div>
      <div class="variant-list">
        ${
          variants
            .map(
              (v) => `<div class="variant">
                <span class="plat-icon">${I.platform(v.platform)}</span>
                <div class="v-info">
                  <b>${esc(v.label || v.platform || "Download")}</b>
                  <small>${esc(v.platform || "")}${v.size ? " · " + esc(v.size) : ""}</small>
                </div>
                <a class="btn-dl" href="${esc(v.url)}" target="_blank" rel="noopener noreferrer">${dlIcon()} Baixar</a>
              </div>`
            )
            .join("") ||
          `<div class="variant">
            <div class="v-info"><b>Nenhum link cadastrado</b><small>Volte em breve</small></div>
          </div>`
        }
      </div>
    `;

    overlay.classList.add("open");
    document.body.style.overflow = "hidden";
  }

  function closeModal() {
    overlay.classList.remove("open");
    document.body.style.overflow = "";
  }

  function toast(message, type = "") {
    const el = document.createElement("div");
    el.className = "toast " + type;
    el.textContent = message;
    toasts.appendChild(el);
    setTimeout(() => {
      el.style.opacity = "0";
      el.style.transition = "0.2s";
      setTimeout(() => el.remove(), 220);
    }, 3000);
  }

  async function init() {
    renderCategories();
    grid.innerHTML = Array.from({ length: 6 }, () => '<div class="skeleton"></div>').join("");

    try {
      projects = await window.DL.listProjects();
    } catch (error) {
      console.error(error);
      toast("Erro ao carregar o catálogo.", "err");
      projects = [];
    }

    document.body.classList.add("play-in");
    render();
    renderCategories();
    setTimeout(() => document.body.classList.remove("play-in"), 1600);

    if (window.DL.needsSetup) {
      const note = document.getElementById("setupNote");
      if (note) note.hidden = false;
    } else if (window.DL.demo) {
      toast("Modo demo: os projetos ficam salvos neste navegador.");
    }
  }

  catbar.addEventListener("click", (event) => {
    const button = event.target.closest("[data-cat]");
    if (!button) return;
    category = button.dataset.cat;
    renderCategories();
    render();
  });

  search.addEventListener("input", () => {
    query = search.value;
    render();
  });

  grid.addEventListener("click", (event) => {
    const download = event.target.closest("[data-download]");
    if (download) {
      event.stopPropagation();
      window.open(download.dataset.download, "_blank", "noopener");
      return;
    }
    const cardEl = event.target.closest(".card");
    if (cardEl) openProject(cardEl.dataset.id);
  });

  grid.addEventListener("keydown", (event) => {
    if (event.key === "Enter" || event.key === " ") {
      const cardEl = event.target.closest(".card");
      if (cardEl) {
        event.preventDefault();
        openProject(cardEl.dataset.id);
      }
    }
  });

  overlay.addEventListener("click", (event) => {
    if (event.target === overlay || event.target.closest("[data-close]")) closeModal();
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") closeModal();
  });

  init();
})();
