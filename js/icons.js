// ============================================================
//  Downtoload — ícones SVG (sem emojis)
// ============================================================
(function () {
  const svg = (body) =>
    `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;

  const solid = (body) =>
    `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">${body}</svg>`;

  // Ícones disponíveis para os projetos
  const icons = {
    app: svg(
      `<rect x="3.5" y="3.5" width="7" height="7"/><rect x="13.5" y="3.5" width="7" height="7"/><rect x="3.5" y="13.5" width="7" height="7"/><rect x="13.5" y="13.5" width="7" height="7"/>`
    ),
    browser: svg(
      `<rect x="3" y="4" width="18" height="16"/><path d="M3 8.5h18"/><circle cx="6" cy="6.2" r=".7" fill="currentColor" stroke="none"/><circle cx="8.5" cy="6.2" r=".7" fill="currentColor" stroke="none"/>`
    ),
    game: svg(
      `<path d="M7.5 8h9a4 4 0 0 1 3.9 4.9l-.9 3.9a2.4 2.4 0 0 1-4.2 1L13.8 16h-3.6l-1.5 1.8a2.4 2.4 0 0 1-4.2-1l-.9-3.9A4 4 0 0 1 7.5 8Z"/><path d="M8 11v2.5M6.8 12.2h2.4M15.8 11.8h.01M17.6 13.4h.01"/>`
    ),
    tool: svg(
      `<path d="M14.7 6.3a4.4 4.4 0 0 0-6 5.9L3.5 17.4 6.6 20.5l5.2-5.2a4.4 4.4 0 0 0 5.9-6l-2.9 2.9-2.9-2.9 2.8-3Z"/>`
    ),
    design: svg(
      `<path d="M4 20l4-.9L19 8.1a2.9 2.9 0 0 0-4.1-4.1L3.9 15 4 20Z"/><path d="m13.5 5.5 5 5"/>`
    ),
    media: svg(
      `<rect x="3" y="4" width="18" height="16"/><path d="m10 9 5 3-5 3V9Z"/>`
    ),
    music: svg(
      `<path d="M9 18V5.5l10-2V16"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="16.5" cy="16" r="2.5"/>`
    ),
    notes: svg(
      `<path d="M6 3h8l4 4v14H6V3Z"/><path d="M14 3v5h5M9 12h6M9 16h6"/>`
    ),
    cast: svg(
      `<circle cx="12" cy="12" r="1.8" fill="currentColor" stroke="none"/><path d="M8 8a5.7 5.7 0 0 0 0 8M16 8a5.7 5.7 0 0 1 0 8M5 5a9.9 9.9 0 0 0 0 14M19 5a9.9 9.9 0 0 1 0 14"/>`
    ),
    chat: svg(
      `<path d="M4 5h16v11H9l-5 4V5Z"/><path d="M8 9h8M8 12h5"/>`
    ),
    cloud: svg(
      `<path d="M7 18h10a4 4 0 0 0 .5-8A6 6 0 0 0 6 11a3.5 3.5 0 0 0 1 7Z"/>`
    ),
    code: svg(
      `<path d="m8 8-4 4 4 4M16 8l4 4-4 4M13.5 5l-3 14"/>`
    ),
    package: svg(
      `<path d="m12 3 8 4.5v9L12 21l-8-4.5v-9L12 3Z"/><path d="m4 7.5 8 4.5 8-4.5M12 12v9"/>`
    ),
    download: svg(
      `<path d="M12 3v12"/><path d="m7 11 5 5 5-5"/><path d="M4 21h16"/>`
    ),
    upload: svg(
      `<path d="M12 21V9"/><path d="m7 13 5-5 5 5"/><path d="M4 3h16"/>`
    ),
    file: svg(
      `<path d="M6 3h8l4 4v14H6V3Z"/><path d="M14 3v5h5"/>`
    ),
    search: svg(
      `<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>`
    ),
    plus: svg(`<path d="M12 5v14M5 12h14"/>`),
    edit: svg(
      `<path d="M4 20l4-.9L19 8.1a2.9 2.9 0 0 0-4.1-4.1L3.9 15 4 20Z"/>`
    ),
    trash: svg(
      `<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5"/>`
    ),
    close: svg(`<path d="M6 6l12 12M18 6 6 18"/>`),
    check: svg(`<path d="m5 12 5 5L20 7"/>`),
    star: solid(
      `<path d="m12 3 2.7 5.8 6.3.7-4.7 4.3 1.3 6.2L12 17l-5.6 3 1.3-6.2L3 9.5l6.3-.7L12 3Z"/>`
    )
  };

  // Plataformas
  const platforms = {
    Android: solid(
      `<path d="M7.2 9h9.6v6.4a2.4 2.4 0 0 1-2.4 2.4h-.4v3h-1.8v-3h-1.6v3H8.8v-3h-.4a2.4 2.4 0 0 1-2.4-2.4V9Zm-1.8 0a1.1 1.1 0 0 1 1.8.8v5.4a1.1 1.1 0 0 1-2.2 0V9.8c0-.3.1-.6.4-.8Zm13.2 0a1.1 1.1 0 0 1 1.8.8v5.4a1.1 1.1 0 0 1-2.2 0V9.8c0-.3.1-.6.4-.8ZM8.1 8a4.6 4.6 0 0 1 7.8 0H8.1Zm2.6-4.7.9 1.6-1 .3-.9-1.6 1-.3Zm3.6 0 .9.3-.9 1.6-1-.3.9-1.6Z"/>`
    ),
    Windows: solid(
      `<path d="M3 4.7 11 3.6v7.6H3V4.7Zm9-1.2L21 2.2v9H12V3.5ZM3 12.4h8v7.5L3 18.8v-6.4Zm9 0h9v9l-9-1.3v-7.7Z"/>`
    ),
    macOS: solid(
      `<path d="M16.4 12.8c0-2 1.6-3 1.7-3.1-1-1.4-2.4-1.6-2.9-1.6-1.2-.1-2.4.7-3 .7-.6 0-1.6-.7-2.6-.7-1.3 0-2.6.8-3.3 2-1.4 2.5-.4 6.1 1 8.1.7 1 1.5 2.1 2.5 2.1 1 0 1.4-.6 2.6-.6s1.5.6 2.6.6c1.1 0 1.8-1 2.4-2 .8-1.2 1.1-2.3 1.1-2.4-.1 0-2.1-.8-2.1-3.1ZM14.3 7c.5-.6.9-1.5.8-2.4-.8 0-1.8.5-2.4 1.2-.5.5-.9 1.4-.8 2.3.9.1 1.8-.5 2.4-1.1Z"/>`
    ),
    Linux: svg(
      `<rect x="3" y="4" width="18" height="16"/><path d="m7 9 3 3-3 3M12.5 15H17"/>`
    ),
    iOS: svg(
      `<rect x="7" y="2.5" width="10" height="19"/><path d="M10.5 5h3M11 18.5h2"/>`
    ),
    Web: svg(
      `<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.6 2.6 2.6 15.4 0 18M12 3c-2.6 2.6-2.6 15.4 0 18"/>`
    ),
    Outros: svg(
      `<path d="m12 3 8 4.5v9L12 21l-8-4.5v-9L12 3Z"/><path d="m4 7.5 8 4.5 8-4.5M12 12v9"/>`
    )
  };

  const normalize = (name) => {
    const key = String(name || "").toLowerCase();
    const found = Object.keys(platforms).find((p) => p.toLowerCase() === key);
    return found || "Outros";
  };

  window.DLI = {
    icons,
    platforms,
    icon(name) {
      return icons[name] || null;
    },
    platform(name) {
      return platforms[normalize(name)];
    }
  };
})();
