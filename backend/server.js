"use strict";

require("dotenv").config();
const { loadConfig } = require("./src/config");
const { createTransporter } = require("./src/mailer");
const { createApp } = require("./src/app");

let config;
try {
  config = loadConfig();
} catch (error) {
  console.error(error.message);
  process.exit(1);
}

if (config.allowedOrigins.length === 0) {
  console.warn(
    "ALLOWED_ORIGINS não definido: requisições de navegador vindas de outros domínios serão bloqueadas pelo CORS."
  );
}

const transporter = createTransporter(config);
const app = createApp({ config, transporter });

app.listen(config.port, () => {
  console.log(`Servidor rodando na porta ${config.port}`);
});
