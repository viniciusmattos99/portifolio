"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { createTransporter, buildMail, RESEND_URL } = require("../src/mailer");

const config = {
  resendApiKey: "re_teste",
  emailTo: "dono@example.com",
  emailFrom: "Portfólio <onboarding@resend.dev>",
};

function jsonResponse(status, body) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

test("buildMail monta o payload do Resend", () => {
  const mail = buildMail(
    { name: "Maria", email: "maria@example.com", message: "Olá" },
    config
  );
  assert.deepEqual(mail, {
    from: "Portfólio <onboarding@resend.dev>",
    to: ["dono@example.com"],
    reply_to: "maria@example.com",
    subject: "Portfólio - novo contato",
    text: "Nome: Maria\nE-mail: maria@example.com\n\nMensagem:\nOlá\n",
  });
});

test("sendMail faz POST autenticado na API do Resend", async () => {
  const calls = [];
  const transporter = createTransporter(config, {
    fetchImpl: async (url, options) => {
      calls.push({ url, options });
      return jsonResponse(200, { id: "abc" });
    },
  });

  const result = await transporter.sendMail({ subject: "x" });
  assert.deepEqual(result, { id: "abc" });
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, RESEND_URL);
  assert.equal(calls[0].options.method, "POST");
  assert.equal(calls[0].options.headers.Authorization, "Bearer re_teste");
  assert.deepEqual(JSON.parse(calls[0].options.body), { subject: "x" });
});

test("resposta de erro vira código sem detalhes da mensagem", async () => {
  const transporter = createTransporter(config, {
    fetchImpl: async () =>
      jsonResponse(403, {
        statusCode: 403,
        name: "validation_error",
        message: "You can only send testing emails to dono@example.com",
      }),
  });

  await assert.rejects(transporter.sendMail({}), (error) => {
    assert.equal(error.code, "RESEND_403_validation_error");
    assert.doesNotMatch(error.message, /dono@example/);
    return true;
  });
});

test("falha de rede vira RESEND_NETWORK", async () => {
  const transporter = createTransporter(config, {
    fetchImpl: async () => {
      throw new TypeError("fetch failed");
    },
  });
  await assert.rejects(transporter.sendMail({}), { code: "RESEND_NETWORK" });
});

test("aborta após o timeout com RESEND_TIMEOUT", async () => {
  const transporter = createTransporter(config, {
    timeoutMs: 20,
    fetchImpl: (url, { signal }) =>
      new Promise((resolve, reject) => {
        signal.addEventListener("abort", () => {
          const error = new Error("aborted");
          error.name = "AbortError";
          reject(error);
        });
      }),
  });
  await assert.rejects(transporter.sendMail({}), { code: "RESEND_TIMEOUT" });
});
