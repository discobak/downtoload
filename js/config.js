// ============================================================
//  Downtoload — configuração
//  A publishable/anon key é pública por design. A segurança
//  vem das regras (RLS) criadas pelo supabase/schema.sql.
//  NUNCA coloque a secret key / service_role aqui.
// ============================================================
window.DOWNTOLOAD_CONFIG = {
  SUPABASE_URL: "https://amfbsseqmlbcyspgvvhk.supabase.co",
  SUPABASE_ANON_KEY: "sb_publishable_hoQE6KMuF69WaerDsnwXjQ_pmFJooJc",

  // Login do painel.
  // No modo demo: usuário "nonicon" e senha "565656".
  // No Supabase: use um e-mail REAL (Gmail, Outlook…), porque o Supabase
  // recusa domínios que não existem (ex: downtoload.app).
  //
  // Se você preencher ADMIN_EMAIL, o login "nonicon" passa a apontar
  // para esse e-mail. Sem ele, digite o e-mail completo no campo usuário.
  ADMIN_USER: "nonicon",
  ADMIN_EMAIL: "",
  ADMIN_EMAIL_DOMAIN: "downtoload.app",

  // Contas TOP: painel completo. Qualquer outra conta só publica
  // em DTL Contributors depois de aprovada no painel.
  // (As mesmas contas ficam travadas no banco em supabase/contributors.sql)
  ADMIN_EMAILS: ["hullamariah@gmail.com", "arthurg.santos@proton.me", "zk4yy@proton.me", "windowsntliker@yahoo.com"],

  SITE_NAME: "Downtoload"
};
