"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { loadConfig, parseList } = require("../src/config");

test("falha quando credenciais obrigatórias estão ausentes", () => {
  assert.throws(() => loadConfig({}), /EMAIL_USER, EMAIL_PASS/);
  assert.throws(() => loadConfig({ EMAIL_USER: "a@b.com" }), /EMAIL_PASS/);
});

test("aplica defaults e lê listas de origens", () => {
  const config = loadConfig({
    EMAIL_USER: "a@b.com",
    EMAIL_PASS: "segredo",
    ALLOWED_ORIGINS: " https://site.com , http://localhost:5500 ,",
  });
  assert.equal(config.port, 3000);
  assert.equal(config.emailTo, "a@b.com");
  assert.equal(config.trustProxy, false);
  assert.deepEqual(config.allowedOrigins, ["https://site.com", "http://localhost:5500"]);
});

test("parseList ignora vazios", () => {
  assert.deepEqual(parseList(undefined), []);
  assert.deepEqual(parseList(",, ,"), []);
});
