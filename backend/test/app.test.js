"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { createApp } = require("../src/app");

const ORIGIN = "https://portfolio.example";

const baseConfig = {
  resendApiKey: "re_nao_usado",
  emailFrom: "Portfólio <onboarding@resend.dev>",
  emailTo: "dono@example.com",
  allowedOrigins: [ORIGIN],
  trustProxy: false,
  rateLimitWindowMs: 60_000,
  rateLimitMax: 3,
};

const validBody = {
  name: "Maria Silva",
  email: "maria@example.com",
  message: "Olá, gostaria de conversar sobre uma vaga.",
};

function fakeTransporter({ fail = false } = {}) {
  const sent = [];
  return {
    sent,
    async sendMail(mail) {
      if (fail) {
        const error = new Error("auth failed for dono@example.com / senha");
        error.code = "RESEND_401";
        throw error;
      }
      sent.push(mail);
      return { messageId: "1" };
    },
  };
}

const silentLogger = { error() {}, warn() {}, log() {} };

async function withServer(options, fn) {
  const transporter = options.transporter || fakeTransporter();
  const app = createApp({
    config: { ...baseConfig, ...options.config },
    transporter,
    logger: options.logger || silentLogger,
  });
  const server = app.listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  const url = `http://127.0.0.1:${server.address().port}`;
  try {
    await fn({ url, transporter });
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

function post(url, body, headers = {}) {
  return fetch(`${url}/enviarEmail`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: ORIGIN, ...headers },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

test("envia e-mail com dados válidos", async () => {
  await withServer({}, async ({ url, transporter }) => {
    const res = await post(url, validBody);
    assert.equal(res.status, 200);
    assert.equal(transporter.sent.length, 1);
    const mail = transporter.sent[0];
    assert.deepEqual(mail.to, ["dono@example.com"]);
    assert.equal(mail.from, "Portfólio <onboarding@resend.dev>");
    assert.equal(mail.reply_to, "maria@example.com");
    assert.match(mail.text, /Nome: Maria Silva/);
    assert.match(mail.text, /Olá, gostaria/);
  });
});

test("retorna 400 com erros por campo e não envia", async () => {
  await withServer({}, async ({ url, transporter }) => {
    const res = await post(url, { name: "A", email: "x", message: "oi" });
    assert.equal(res.status, 400);
    const json = await res.json();
    assert.ok(json.errors.name && json.errors.email && json.errors.message);
    assert.equal(transporter.sent.length, 0);
  });
});

test("honeypot preenchido responde 200 mas não envia", async () => {
  await withServer({}, async ({ url, transporter }) => {
    const res = await post(url, { ...validBody, website: "spam" });
    assert.equal(res.status, 200);
    assert.equal(transporter.sent.length, 0);
  });
});

test("rejeita Content-Type diferente de JSON", async () => {
  await withServer({}, async ({ url }) => {
    const res = await post(url, "name=a", {
      "Content-Type": "application/x-www-form-urlencoded",
    });
    assert.equal(res.status, 415);
  });
});

test("rejeita JSON malformado sem vazar stack trace", async () => {
  await withServer({}, async ({ url }) => {
    const res = await post(url, "{ invalido");
    assert.equal(res.status, 400);
    const text = await res.text();
    assert.doesNotMatch(text, /at |node_modules|SyntaxError/);
  });
});

test("rejeita corpo acima de 10kb", async () => {
  await withServer({}, async ({ url }) => {
    const res = await post(url, { ...validBody, message: "x".repeat(20_000) });
    assert.equal(res.status, 413);
  });
});

test("falha no envio retorna 502 genérico e não vaza detalhes", async () => {
  const logged = [];
  const logger = { error: (...args) => logged.push(args.join(" ")) };
  await withServer(
    { transporter: fakeTransporter({ fail: true }), logger },
    async ({ url }) => {
      const res = await post(url, validBody);
      assert.equal(res.status, 502);
      const text = await res.text();
      assert.doesNotMatch(text, /RESEND_|senha|dono@example/);
      assert.equal(logged.length, 1);
      assert.doesNotMatch(logged[0], /senha|maria@example/);
    }
  );
});

test("aplica rate limit por IP", async () => {
  await withServer({}, async ({ url }) => {
    for (let i = 0; i < 3; i += 1) {
      assert.equal((await post(url, validBody)).status, 200);
    }
    const blocked = await post(url, validBody);
    assert.equal(blocked.status, 429);
    assert.ok(blocked.headers.get("retry-after"));
  });
});

test("CORS libera somente origens configuradas", async () => {
  await withServer({}, async ({ url }) => {
    const allowed = await post(url, validBody);
    assert.equal(allowed.headers.get("access-control-allow-origin"), ORIGIN);

    const denied = await post(url, validBody, { Origin: "https://malicioso.example" });
    assert.equal(denied.headers.get("access-control-allow-origin"), null);
  });
});

test("envia cabeçalhos de segurança e oculta X-Powered-By", async () => {
  await withServer({}, async ({ url }) => {
    const res = await fetch(url);
    assert.equal(res.status, 200);
    assert.equal(res.headers.get("x-powered-by"), null);
    assert.equal(res.headers.get("x-content-type-options"), "nosniff");
    assert.equal(res.headers.get("x-frame-options"), "DENY");
  });
});

test("rotas desconhecidas retornam 404 JSON", async () => {
  await withServer({}, async ({ url }) => {
    const res = await fetch(`${url}/.env`);
    assert.equal(res.status, 404);
  });
});

test("preflight OPTIONS libera a origem configurada", async () => {
  await withServer({}, async ({ url }) => {
    const res = await fetch(`${url}/enviarEmail`, {
      method: "OPTIONS",
      headers: {
        Origin: ORIGIN,
        "Access-Control-Request-Method": "POST",
        "Access-Control-Request-Headers": "content-type",
      },
    });
    assert.equal(res.status, 204);
    assert.equal(res.headers.get("access-control-allow-origin"), ORIGIN);
    assert.match(res.headers.get("access-control-allow-methods"), /POST/);
  });
});

test("registra no log a origem recusada", async () => {
  const warned = [];
  const logger = { error() {}, warn: (msg) => warned.push(msg) };
  await withServer({ logger }, async ({ url }) => {
    await post(url, validBody, { Origin: "https://outro.example" });
    assert.ok(warned.some((m) => m.includes("https://outro.example")));
  });
});
