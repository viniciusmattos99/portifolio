"use strict";

const express = require("express");
const cors = require("cors");
const { validateContact } = require("./validation");
const { createRateLimiter } = require("./rateLimit");
const { buildMail } = require("./mailer");
const { normalizeOrigin } = require("./config");

/**
 * Cria a aplicação Express. O transporter é injetado para permitir testes
 * sem envio real de e-mail.
 */
function createApp({ config, transporter, logger = console }) {
  const app = express();

  app.disable("x-powered-by");
  app.set("trust proxy", config.trustProxy);

  // Cabeçalhos de segurança básicos (API não serve HTML).
  app.use((req, res, next) => {
    res.set({
      "X-Content-Type-Options": "nosniff",
      "X-Frame-Options": "DENY",
      "Referrer-Policy": "no-referrer",
      "Content-Security-Policy": "default-src 'none'; frame-ancestors 'none'",
      "Cache-Control": "no-store",
    });
    next();
  });

  // CORS restrito às origens configuradas em ALLOWED_ORIGINS.
  app.use(
    cors({
      origin(origin, callback) {
        if (!origin || config.allowedOrigins.includes(normalizeOrigin(origin))) {
          return callback(null, true);
        }
        // Ajuda a diagnosticar ALLOWED_ORIGINS mal configurado (a origem não é sensível).
        logger.warn(`CORS: origem recusada ${String(origin).slice(0, 200)}`);
        return callback(null, false);
      },
      methods: ["POST"],
      allowedHeaders: ["Content-Type"],
      maxAge: 600,
    })
  );

  app.get("/", (req, res) => {
    res.json({ status: "ok" });
  });

  const rateLimiter = createRateLimiter({
    windowMs: config.rateLimitWindowMs,
    max: config.rateLimitMax,
  });
  app.locals.rateLimiter = rateLimiter;

  app.post(
    "/enviarEmail",
    rateLimiter,
    (req, res, next) => {
      if (!req.is("application/json")) {
        return res
          .status(415)
          .json({ message: "Content-Type deve ser application/json." });
      }
      return next();
    },
    express.json({ limit: "10kb", strict: true }),
    async (req, res) => {
      const result = validateContact(req.body);

      if (result.spam) {
        // Responde como sucesso para não dar pistas ao bot, mas não envia nada.
        return res.status(200).json({ message: "Mensagem enviada com sucesso!" });
      }

      if (!result.valid) {
        return res
          .status(400)
          .json({ message: "Verifique os campos do formulário.", errors: result.errors });
      }

      try {
        await transporter.sendMail(buildMail(result.data, config));
        return res.status(200).json({ message: "Mensagem enviada com sucesso!" });
      } catch (error) {
        // Registra só código/mensagem: o erro do provedor de e-mail pode conter
        // dados da conexão e da mensagem do visitante.
        logger.error("Falha ao enviar e-mail:", error && (error.code || error.message));
        return res
          .status(502)
          .json({ message: "Não foi possível enviar a mensagem. Tente novamente mais tarde." });
      }
    }
  );

  app.use((req, res) => {
    res.status(404).json({ message: "Recurso não encontrado." });
  });

  // Handler de erros: nunca devolve stack trace ao cliente.
  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    if (err.type === "entity.too.large") {
      return res.status(413).json({ message: "Mensagem muito grande." });
    }
    if (err.type === "entity.parse.failed") {
      return res.status(400).json({ message: "JSON inválido." });
    }
    logger.error("Erro inesperado:", err && err.message);
    return res.status(500).json({ message: "Erro interno." });
  });

  return app;
}

module.exports = { createApp };
