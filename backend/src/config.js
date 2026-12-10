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

function loadConfig(env = process.env) {
  const missing = ["EMAIL_USER", "EMAIL_PASS"].filter((key) => !env[key]);
  if (missing.length > 0) {
    throw new Error(
      `Variáveis de ambiente obrigatórias ausentes: ${missing.join(", ")}`
    );
  }

  return {
    port: Number(env.PORT) || 3000,
    emailUser: env.EMAIL_USER,
    emailPass: env.EMAIL_PASS,
    emailTo: env.EMAIL_TO || env.EMAIL_USER,
    smtpService: env.SMTP_SERVICE || "iCloud",
    allowedOrigins: parseList(env.ALLOWED_ORIGINS),
    // Necessário atrás de proxy (Render) para obter o IP real no rate limit.
    trustProxy: env.TRUST_PROXY === "true" ? 1 : false,
    rateLimitWindowMs: Number(env.RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000,
    rateLimitMax: Number(env.RATE_LIMIT_MAX) || 5,
  };
}

module.exports = { loadConfig, parseList };
