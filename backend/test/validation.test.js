"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { validateContact, isValidEmail } = require("../src/validation");

const valid = {
  name: "Maria Silva",
  email: "maria@example.com",
  message: "Olá, gostaria de conversar sobre uma vaga.",
};

test("aceita um formulário válido e normaliza os campos", () => {
  const result = validateContact({
    ...valid,
    name: "  Maria Silva  ",
    email: " Maria@Example.COM ",
  });
  assert.equal(result.valid, true);
  assert.deepEqual(result.data, {
    name: "Maria Silva",
    email: "maria@example.com",
    message: valid.message,
  });
});

test("descarta campos extras do corpo", () => {
  const result = validateContact({ ...valid, admin: true, to: "x@y.com" });
  assert.equal(result.valid, true);
  assert.deepEqual(Object.keys(result.data).sort(), ["email", "message", "name"]);
});

test("rejeita corpo ausente, array ou não-objeto", () => {
  for (const body of [null, undefined, [], "texto", 42]) {
    assert.equal(validateContact(body).valid, false);
  }
});

test("rejeita campos ausentes ou de tipo errado", () => {
  const result = validateContact({ name: 123, email: ["a@b.com"], message: {} });
  assert.equal(result.valid, false);
  assert.ok(result.errors.name);
  assert.ok(result.errors.email);
  assert.ok(result.errors.message);
});

test("rejeita nome curto/longo e mensagem curta/longa", () => {
  assert.ok(validateContact({ ...valid, name: "A" }).errors.name);
  assert.ok(validateContact({ ...valid, name: "A".repeat(101) }).errors.name);
  assert.ok(validateContact({ ...valid, message: "curta" }).errors.message);
  assert.ok(validateContact({ ...valid, message: "x".repeat(5001) }).errors.message);
});

test("rejeita strings só com espaços", () => {
  const result = validateContact({ name: "   ", email: valid.email, message: "          " });
  assert.equal(result.valid, false);
  assert.ok(result.errors.name);
  assert.ok(result.errors.message);
});

test("bloqueia injeção de cabeçalho (CRLF) em nome e e-mail", () => {
  const nameAttack = validateContact({ ...valid, name: "Ana\r\nBcc: vitima@x.com" });
  assert.equal(nameAttack.valid, false);
  assert.ok(nameAttack.errors.name);

  const emailAttack = validateContact({
    ...valid,
    email: "ana@x.com\nBcc: vitima@x.com",
  });
  assert.equal(emailAttack.valid, false);
  assert.ok(emailAttack.errors.email);
});

test("remove caracteres de controle da mensagem, mas mantém quebras de linha", () => {
  const result = validateContact({ ...valid, message: "Linha 1\u0000\u0007\nLinha 2 ok" });
  assert.equal(result.valid, true);
  assert.equal(result.data.message, "Linha 1\nLinha 2 ok");
});

test("sinaliza spam quando o honeypot é preenchido", () => {
  const result = validateContact({ ...valid, website: "http://spam.example" });
  assert.equal(result.valid, false);
  assert.equal(result.spam, true);
});

test("isValidEmail", () => {
  for (const ok of ["a@b.co", "nome.sobrenome+tag@empresa.com.br"]) {
    assert.equal(isValidEmail(ok), true, ok);
  }
  for (const bad of [
    "",
    "semarroba.com",
    "a@b",
    "a@@b.com",
    "a b@c.com",
    "a@b.c",
    "<script>@x.com",
    `${"a".repeat(250)}@x.com`,
    null,
  ]) {
    assert.equal(isValidEmail(bad), false, String(bad));
  }
});
