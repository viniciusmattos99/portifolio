"use strict";

/**
 * Lê e valida a configuração a partir das variáveis de ambiente.
 * Nenhum valor sensível possui default no código: tudo vem do .env.
 */
function parseList(value) {
  return (value || "")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

/**
 * Normaliza uma origem para comparação: remove aspas, espaços, barras finais
 * e caminhos, e converte para minúsculas ("https://Site.app/" -> "https://site.app").
 */
function normalizeOrigin(value) {
  const cleaned = String(value || "")
    .trim()
    .replace(/^["']|["']$/g, "");
  try {
    return new URL(cleaned).origin.toLowerCase();
  } catch {
    return cleaned.replace(/\/+$/, "").toLowerCase();
  }
}

function loadConfig(env = process.env) {
  const missing = ["RESEND_API_KEY", "EMAIL_TO"].filter((key) => !env[key]);
  if (missing.length > 0) {
    throw new Error(
      `Variáveis de ambiente obrigatórias ausentes: ${missing.join(", ")}`
    );
  }

  return {
    port: Number(env.PORT) || 3000,
    resendApiKey: env.RESEND_API_KEY,
    emailTo: env.EMAIL_TO.trim(),
    // Sem domínio verificado no Resend, use o remetente de testes: ele só
    // entrega para o e-mail da própria conta Resend (que deve ser o EMAIL_TO).
    emailFrom: (env.EMAIL_FROM || "Portfólio <onboarding@resend.dev>").trim(),
    allowedOrigins: parseList(env.ALLOWED_ORIGINS).map(normalizeOrigin),
    // Necessário atrás de proxy (Render) para obter o IP real no rate limit.
    trustProxy: env.TRUST_PROXY === "true" ? 1 : false,
    rateLimitWindowMs: Number(env.RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000,
    rateLimitMax: Number(env.RATE_LIMIT_MAX) || 5,
  };
}

module.exports = { loadConfig, parseList, normalizeOrigin };
