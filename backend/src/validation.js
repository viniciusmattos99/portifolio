"use strict";

const LIMITS = Object.freeze({
  name: { min: 2, max: 100 },
  email: { max: 254 },
  message: { min: 10, max: 5000 },
});

// Formato prático de e-mail (sem espaços, um @, domínio com ponto e TLD >= 2).
const EMAIL_REGEX = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}$/;

// Caracteres de controle (inclui CR/LF, usados em injeção de cabeçalho de e-mail).
const CONTROL_CHARS = new RegExp("[\\u0000-\\u0008\\u000B\\u000C\\u000E-\\u001F\\u007F]", "g");
const LINE_BREAKS = new RegExp("[\\r\\n\\u2028\\u2029]");

function isValidEmail(email) {
  return (
    typeof email === "string" &&
    email.length <= LIMITS.email.max &&
    EMAIL_REGEX.test(email)
  );
}

/**
 * Valida e normaliza o corpo do formulário de contato.
 * Retorna { valid: true, data } ou { valid: false, errors }.
 * Campos inesperados são descartados (apenas name, email e message seguem adiante).
 */
function validateContact(body) {
  const errors = {};

  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { valid: false, errors: { body: "Requisição inválida." } };
  }

  const { name, email, message, website } = body;

  // Honeypot: campo invisível para humanos; bots costumam preenchê-lo.
  if (website !== undefined && website !== "") {
    return { valid: false, spam: true, errors: { body: "Requisição inválida." } };
  }

  if (typeof name !== "string") {
    errors.name = "Informe seu nome.";
  } else if (LINE_BREAKS.test(name)) {
    errors.name = "O nome não pode conter quebras de linha.";
  }

  if (typeof email !== "string") {
    errors.email = "Informe seu e-mail.";
  } else if (LINE_BREAKS.test(email)) {
    errors.email = "Insira um e-mail válido.";
  }

  if (typeof message !== "string") {
    errors.message = "Escreva uma mensagem.";
  }

  if (Object.keys(errors).length > 0) {
    return { valid: false, errors };
  }

  const data = {
    name: name.replace(CONTROL_CHARS, "").trim(),
    email: email.trim().toLowerCase(),
    message: message.replace(CONTROL_CHARS, "").trim(),
  };

  if (data.name.length < LIMITS.name.min || data.name.length > LIMITS.name.max) {
    errors.name = `O nome deve ter entre ${LIMITS.name.min} e ${LIMITS.name.max} caracteres.`;
  }

  if (!isValidEmail(data.email)) {
    errors.email = "Insira um e-mail válido.";
  }

  if (
    data.message.length < LIMITS.message.min ||
    data.message.length > LIMITS.message.max
  ) {
    errors.message = `A mensagem deve ter entre ${LIMITS.message.min} e ${LIMITS.message.max} caracteres.`;
  }

  if (Object.keys(errors).length > 0) {
    return { valid: false, errors };
  }

  return { valid: true, data };
}

module.exports = { validateContact, isValidEmail, LIMITS };
