// ============================================================
//  Downtoload — configuração
//  A publishable/anon key é pública por design. A segurança
//  vem das regras (RLS) criadas pelo supabase/schema.sql.
//  NUNCA coloque a secret key / service_role aqui.
// ============================================================
window.DOWNTOLOAD_CONFIG = {
  SUPABASE_URL: "https://amfbsseqmlbcyspgvvhk.supabase.co",
  SUPABASE_ANON_KEY: "sb_publishable_hoQE6KMuF69WaerDsnwXjQ_pmFJooJc",

  // Login do painel: digite "nonicon" e a senha "565656".
  // O site converte o usuário para o e-mail abaixo no Supabase Auth.
  ADMIN_USER: "nonicon",
  ADMIN_EMAIL_DOMAIN: "downtoload.app",

  SITE_NAME: "Downtoload"
};
