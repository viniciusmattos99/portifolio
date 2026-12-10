"use strict";

(function () {
  // Backend local em desenvolvimento, Render em produção.
  const isLocal = ["localhost", "127.0.0.1"].includes(window.location.hostname);
  const API_URL = isLocal
    ? "http://localhost:3000/enviarEmail"
    : "https://portifolio-x43c.onrender.com/enviarEmail";

  const EMAIL_REGEX = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}$/;
  const REQUEST_TIMEOUT_MS = 20000;

  // Mesmas regras do backend (o backend continua sendo a fonte da verdade).
  function validate(data) {
    const errors = {};
    if (data.name.length < 2 || data.name.length > 100) {
      errors.name = "Informe seu nome (2 a 100 caracteres).";
    }
    if (data.email.length > 254 || !EMAIL_REGEX.test(data.email)) {
      errors.email = "Insira um e-mail válido.";
    }
    if (data.message.length < 10 || data.message.length > 5000) {
      errors.message = "A mensagem deve ter entre 10 e 5000 caracteres.";
    }
    return errors;
  }

  function showErrors(form, errors) {
    ["name", "email", "message"].forEach((field) => {
      const input = form.elements[field];
      const output = document.getElementById(field + "Error");
      const msg = errors[field] || "";
      output.textContent = msg; // textContent: nunca interpreta HTML
      input.setAttribute("aria-invalid", msg ? "true" : "false");
    });
    const first = ["name", "email", "message"].find((f) => errors[f]);
    if (first) form.elements[first].focus();
  }

  function setStatus(text, type) {
    const status = document.getElementById("formStatus");
    status.textContent = text;
    status.className = "form-status" + (type ? " " + type : "");
  }

  function readForm(form) {
    return {
      name: form.elements.name.value.trim(),
      email: form.elements.email.value.trim(),
      message: form.elements.message.value.trim(),
      website: form.elements.website.value,
    };
  }

  async function handleSubmit(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const button = document.getElementById("submitBtn");
    const data = readForm(form);

    const errors = validate(data);
    showErrors(form, errors);
    if (Object.keys(errors).length > 0) {
      setStatus("Verifique os campos destacados.", "error");
      return;
    }

    button.disabled = true;
    setStatus("Enviando...", "");

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

    try {
      const res = await fetch(API_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
        signal: controller.signal,
      });
      const result = await res.json().catch(() => ({}));

      if (res.ok) {
        form.reset();
        setStatus(result.message || "Mensagem enviada com sucesso!", "success");
      } else {
        if (result.errors) showErrors(form, result.errors);
        setStatus(result.message || "Não foi possível enviar a mensagem.", "error");
      }
    } catch (err) {
      setStatus(
        err.name === "AbortError"
          ? "O servidor demorou para responder. Tente novamente em instantes."
          : "Não foi possível enviar a mensagem. Verifique sua conexão.",
        "error"
      );
    } finally {
      clearTimeout(timer);
      button.disabled = false;
    }
  }

  function setupMenu() {
    const toggle = document.getElementById("close-menu");
    document.querySelectorAll(".menu a").forEach((link) => {
      link.addEventListener("click", () => {
        toggle.checked = false;
      });
    });
  }

  function setupBackToTop() {
    const button = document.getElementById("backBtn");
    const update = () => {
      button.classList.toggle("visible", window.scrollY > 300);
    };
    window.addEventListener("scroll", update, { passive: true });
    update();
  }

  document.addEventListener("DOMContentLoaded", () => {
    document.getElementById("year").textContent = String(new Date().getFullYear());
    // Listener registrado uma única vez (antes era adicionado a cada digitação).
    document.getElementById("form").addEventListener("submit", handleSubmit);
    setupMenu();
    setupBackToTop();
  });
})();
