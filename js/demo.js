// Dados de exemplo usados apenas no modo demo (sem Supabase).
window.DL_DEMO = [
  {
    id: "demo-phoenix",
    name: "Phoenix",
    bio: "Navegador leve, rápido e sem anúncios para o dia a dia.",
    description:
      "Phoenix é um navegador focado em velocidade e privacidade.\n\n• Bloqueador de anúncios e rastreadores\n• Abas suspensas para economizar memória\n• Modo leitura e tema escuro\n• Sincronização opcional de favoritos\n\nRequisitos: Android 8+ ou Windows 10+.",
    notes:
      "1. Baixe o APK (Android) ou o instalador (Windows).\n2. No PC, extraia o .zip e execute o instalador.\n3. No Android, abra o APK e permita a instalação de fontes desconhecidas.\n4. Pronto — não precisa de conta.",
    icon: "browser",
    version: "4.6",
    category: "Apps",
    featured: true,
    created_at: "2026-12-01T12:00:00Z",
    updated_at: "2026-12-01T12:00:00Z",
    variants: [
      { platform: "Android", label: "APK universal", url: "https://example.com/phoenix.apk", size: "24 MB", sort_order: 0 },
      { platform: "Windows", label: "Instalador 64-bit", url: "https://example.com/phoenix-setup.exe", size: "58 MB", sort_order: 1 }
    ]
  },
  {
    id: "demo-pixelforge",
    name: "PixelForge",
    bio: "Editor de imagens simples e potente, direto no navegador.",
    description:
      "PixelForge reúne as ferramentas essenciais de edição em uma interface limpa: camadas, seleção inteligente, filtros e exportação em PNG, JPG e WebP.",
    notes:
      "Versão web: abra o link e já começa a usar.\nVersão desktop: extraia a pasta, abra PixelForge.exe e pronto.",
    icon: "design",
    version: "2.3",
    category: "Design",
    featured: true,
    created_at: "2026-11-28T12:00:00Z",
    updated_at: "2026-11-28T12:00:00Z",
    variants: [
      { platform: "Web", label: "Usar no navegador", url: "https://example.com/pixelforge", size: "", sort_order: 0 },
      { platform: "Windows", label: "Versão desktop", url: "https://example.com/pixelforge.exe", size: "41 MB", sort_order: 1 }
    ]
  },
  {
    id: "demo-loopbox",
    name: "Loopbox",
    bio: "Player de música com playlists locais e visualizador.",
    description:
      "Loopbox toca seus arquivos locais sem depender de internet. Suporta MP3, FLAC, OGG e WAV, com playlists, equalizador e visualizador em tempo real.",
    notes:
      "Android: instale o APK normalmente.\nLinux: dê permissão de execução no AppImage (botão direito → Propriedades) e abra.",
    icon: "music",
    version: "1.9",
    category: "Mídia",
    featured: false,
    created_at: "2026-11-20T12:00:00Z",
    updated_at: "2026-11-20T12:00:00Z",
    variants: [
      { platform: "Android", label: "APK", url: "https://example.com/loopbox.apk", size: "18 MB", sort_order: 0 },
      { platform: "Linux", label: "AppImage", url: "https://example.com/loopbox.AppImage", size: "52 MB", sort_order: 1 }
    ]
  },
  {
    id: "demo-blockstar",
    name: "Blockstar",
    bio: "Puzzle viciante de encaixar blocos, sem propaganda.",
    description:
      "Blockstar é um jogo de puzzle relaxante com mais de 200 níveis, modo infinito e conquistas. Sem anúncios e sem compras dentro do app.",
    notes:
      "Abra o APK, instale e jogue. Se o Android pedir permissão para instalar apps desconhecidos, permita apenas para esta instalação.",
    icon: "game",
    version: "3.1",
    category: "Jogos",
    featured: false,
    created_at: "2026-11-12T12:00:00Z",
    updated_at: "2026-11-12T12:00:00Z",
    variants: [
      { platform: "Android", label: "APK", url: "https://example.com/blockstar.apk", size: "31 MB", sort_order: 0 },
      { platform: "iOS", label: "TestFlight", url: "https://example.com/blockstar-ios", size: "", sort_order: 1 }
    ]
  },
  {
    id: "demo-noteflow",
    name: "NoteFlow",
    bio: "Notas rápidas com markdown, atalhos e sincronização.",
    description:
      "NoteFlow guarda suas ideias em markdown, organiza por pastas e tags e funciona offline. Exporta para HTML, PDF e texto puro.",
    notes:
      "Windows: extraia o .zip e abra NoteFlow.exe.\nmacOS: abra o .dmg e arraste para Aplicativos.\nWeb: use direto pelo navegador.",
    icon: "notes",
    version: "0.8",
    category: "Ferramentas",
    featured: false,
    created_at: "2026-11-05T12:00:00Z",
    updated_at: "2026-11-05T12:00:00Z",
    variants: [
      { platform: "Windows", label: "Instalador", url: "https://example.com/noteflow.exe", size: "36 MB", sort_order: 0 },
      { platform: "macOS", label: "DMG", url: "https://example.com/noteflow.dmg", size: "44 MB", sort_order: 1 },
      { platform: "Web", label: "Abrir versão web", url: "https://example.com/noteflow", size: "", sort_order: 2 }
    ]
  },
  {
    id: "demo-aircast",
    name: "AirCast",
    bio: "Transmita a tela do PC para a TV pela rede local.",
    description:
      "AirCast espelha a tela ou uma janela específica para qualquer dispositivo na mesma rede, com baixa latência e sem enviar dados para a nuvem.",
    notes:
      "Extraia a pasta, abra AirCast.exe e escolha a janela que quer espelhar. O celular/TV precisa estar na mesma rede.",
    icon: "cast",
    version: "2.0",
    category: "Mídia",
    featured: false,
    created_at: "2026-10-30T12:00:00Z",
    updated_at: "2026-10-30T12:00:00Z",
    variants: [
      { platform: "Windows", label: "Instalador", url: "https://example.com/aircast.exe", size: "29 MB", sort_order: 0 },
      { platform: "Linux", label: "AppImage", url: "https://example.com/aircast.AppImage", size: "47 MB", sort_order: 1 }
    ]
  }
];
