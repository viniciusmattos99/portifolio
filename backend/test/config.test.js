"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { loadConfig, parseList } = require("../src/config");

test("falha quando variáveis obrigatórias estão ausentes", () => {
  assert.throws(() => loadConfig({}), /RESEND_API_KEY, EMAIL_TO/);
  assert.throws(() => loadConfig({ RESEND_API_KEY: "re_x" }), /EMAIL_TO/);
});

test("aplica defaults e lê listas de origens", () => {
  const config = loadConfig({
    RESEND_API_KEY: "re_segredo",
    EMAIL_TO: "a@b.com",
    ALLOWED_ORIGINS: " https://site.com , http://localhost:5500 ,",
  });
  assert.equal(config.port, 3000);
  assert.equal(config.emailTo, "a@b.com");
  assert.equal(config.resendApiKey, "re_segredo");
  assert.equal(config.emailFrom, "Portfólio <onboarding@resend.dev>");
  assert.equal(config.trustProxy, false);
  assert.deepEqual(config.allowedOrigins, ["https://site.com", "http://localhost:5500"]);
});

test("parseList ignora vazios", () => {
  assert.deepEqual(parseList(undefined), []);
  assert.deepEqual(parseList(",, ,"), []);
});

test("normalizeOrigin tolera barra final, maiúsculas, aspas e caminho", () => {
  const { normalizeOrigin } = require("../src/config");
  const expected = "https://viniciusmattosdev.netlify.app";
  for (const raw of [
    "https://viniciusmattosdev.netlify.app/",
    "  https://ViniciusMattosDev.Netlify.app  ",
    "\"https://viniciusmattosdev.netlify.app\"",
    "https://viniciusmattosdev.netlify.app/#contato",
  ]) {
    assert.equal(normalizeOrigin(raw), expected, raw);
  }
  // Esquema diferente continua sendo outra origem.
  assert.notEqual(normalizeOrigin("http://viniciusmattosdev.netlify.app"), expected);
});

test("loadConfig normaliza ALLOWED_ORIGINS", () => {
  const config = loadConfig({
    RESEND_API_KEY: "re_x",
    EMAIL_TO: "a@b.com",
    ALLOWED_ORIGINS: "https://site.netlify.app/, HTTP://LOCALHOST:5500",
  });
  assert.deepEqual(config.allowedOrigins, ["https://site.netlify.app", "http://localhost:5500"]);
});
