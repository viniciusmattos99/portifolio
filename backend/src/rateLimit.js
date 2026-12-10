"use strict";

/**
 * Rate limiter simples em memória (janela fixa por IP).
 * Suficiente para uma única instância; para várias instâncias, use um store
 * compartilhado (ex.: Redis).
 */
function createRateLimiter({ windowMs, max, now = Date.now }) {
  const hits = new Map();

  function middleware(req, res, next) {
    const key = req.ip || "unknown";
    const current = now();
    let entry = hits.get(key);

    if (!entry || current >= entry.resetAt) {
      entry = { count: 0, resetAt: current + windowMs };
      hits.set(key, entry);
    }

    entry.count += 1;

    if (entry.count > max) {
      res.set("Retry-After", String(Math.ceil((entry.resetAt - current) / 1000)));
      return res.status(429).json({
        message: "Muitas tentativas. Aguarde alguns minutos e tente novamente.",
      });
    }

    // Limpeza oportunista para o Map não crescer indefinidamente.
    if (hits.size > 10000) {
      for (const [ip, value] of hits) {
        if (current >= value.resetAt) hits.delete(ip);
      }
    }

    return next();
  }

  middleware.reset = () => hits.clear();
  return middleware;
}

module.exports = { createRateLimiter };
