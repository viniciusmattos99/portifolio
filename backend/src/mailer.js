"use strict";

const nodemailer = require("nodemailer");

/** Cria o transporter uma única vez (e não a cada requisição). */
function createTransporter(config) {
  return nodemailer.createTransport({
    service: config.smtpService,
    auth: { user: config.emailUser, pass: config.emailPass },
  });
}

/**
 * Monta a mensagem. O conteúdo vai apenas no corpo em texto puro;
 * o e-mail do visitante só é usado em replyTo após validação
 * (nodemailer também codifica cabeçalhos, evitando injeção de CRLF).
 */
function buildMail({ name, email, message }, config) {
  return {
    from: config.emailUser,
    to: config.emailTo,
    replyTo: { name, address: email },
    subject: "Portfólio - novo contato",
    text: `Nome: ${name}\nE-mail: ${email}\n\nMensagem:\n${message}\n`,
  };
}

module.exports = { createTransporter, buildMail };
