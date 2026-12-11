"use strict";

/**
 * Envio via API HTTP do Resend (porta 443). O plano gratuito do Render
 * bloqueia SMTP de saída (25/465/587), por isso não usamos nodemailer.
 */
const RESEND_URL = "https://api.resend.com/emails";
const DEFAULT_TIMEOUT_MS = 10_000;

function sendError(code) {
  const error = new Error(`Falha ao enviar e-mail (${code})`);
  error.code = code;
  return error;
}

/**
 * Cria o "transporter" uma única vez. Expõe sendMail(mail) como o nodemailer,
 * para que a aplicação e os testes não dependam do provedor.
 */
function createTransporter(
  config,
  { fetchImpl = fetch, timeoutMs = DEFAULT_TIMEOUT_MS } = {}
) {
  return {
    async sendMail(mail) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      try {
        let res;
        try {
          res = await fetchImpl(RESEND_URL, {
            method: "POST",
            headers: {
              Authorization: `Bearer ${config.resendApiKey}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify(mail),
            signal: controller.signal,
          });
        } catch (error) {
          throw sendError(
            error && error.name === "AbortError" ? "RESEND_TIMEOUT" : "RESEND_NETWORK"
          );
        }

        if (!res.ok) {
          // Só o status e o "name" do erro (ex.: validation_error) vão para o log;
          // a "message" do Resend pode citar endereços de e-mail.
          let name = "";
          try {
            const body = await res.json();
            if (body && typeof body.name === "string") {
              name = body.name.replace(/[^a-z_]/gi, "").slice(0, 50);
            }
          } catch {
            // corpo não é JSON: fica só o status
          }
          throw sendError(`RESEND_${res.status}${name ? `_${name}` : ""}`);
        }

        return await res.json().catch(() => ({}));
      } finally {
        clearTimeout(timer);
      }
    },
  };
}

/**
 * Monta a mensagem no formato da API do Resend. O conteúdo vai apenas no
 * corpo em texto puro; o e-mail do visitante (já validado, sem CR/LF) só é
 * usado em reply_to.
 */
function buildMail({ name, email, message }, config) {
  return {
    from: config.emailFrom,
    to: [config.emailTo],
    reply_to: email,
    subject: "Portfólio - novo contato",
    text: `Nome: ${name}\nE-mail: ${email}\n\nMensagem:\n${message}\n`,
  };
}

module.exports = { createTransporter, buildMail, RESEND_URL };
