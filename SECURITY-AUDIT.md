# Auditoria de segurança — Portfólio Vinícius Mattos

**Data:** 09/12/2026
**Escopo:** frontend estático (`index.html`, `assets/`), backend de e-mail (`backend/`), arquivos versionados e histórico do Git.

## Resumo

| # | Severidade | Achado | Status |
|---|------------|--------|--------|
| 1 | **Alta** | Foto de perfil com coordenadas GPS no EXIF | Corrigido no arquivo. **O histórico do Git ainda tem a versão antiga** (ver ação pendente) |
| 2 | **Alta** | Dependências com vulnerabilidades conhecidas (1 crítica, 4 altas em produção) | Corrigido |
| 3 | **Alta** | Backend sem validação de entrada | Corrigido |
| 4 | **Alta** | Sem limite de requisições: dava para usar a conta SMTP para spam | Corrigido |
| 5 | Média | CORS liberado para qualquer origem | Corrigido (exige `ALLOWED_ORIGINS`) |
| 6 | Média | Risco de injeção de cabeçalho de e-mail (CRLF) via `Reply-To` | Corrigido |
| 7 | Média | Log do objeto de erro inteiro do SMTP | Corrigido |
| 8 | Média | CV com telefone e CEP em `assets/docs/`, que seria publicado | Mitigado (pasta ignorada localmente) |
| 9 | Média | Formulário registrava vários listeners de envio e usava `alert()` | Corrigido |
| 10 | Baixa | Faltavam cabeçalhos de segurança; `X-Powered-By` exposto | Corrigido |
| 11 | Baixa | Pasta `public/` servida sem necessidade; dependências não usadas (`googleapis`, `body-parser`) | Corrigido |
| 12 | Baixa | Frontend sem CSP; scripts inline; CSS de terceiros (W3.CSS) sem SRI; `innerHTML` | Corrigido |
| 13 | Info | SQL injection | Não se aplica (não há banco de dados) |
| 14 | Info | `.env` / segredos no repositório | Nada encontrado (histórico verificado) |

## Detalhes

### 1. Localização GPS na foto de perfil (Alta)
`assets/img/profile.JPEG` (foto de iPhone) trazia o bloco GPS no EXIF, com latitude e longitude de onde foi tirada, que pode ser a residência. Qualquer visitante podia baixar a imagem e ler essas coordenadas.
**Correção:** a imagem foi regravada sem nenhum metadado e redimensionada (1,09 MB → 46 KB).
**Ação pendente:** a versão original continua no commit `2474b4e`. Se o repositório for público, reescreva o histórico (por exemplo, `git filter-repo --path assets/img/profile.JPEG --invert-paths` e depois adicione de novo a versão limpa) e faça force-push. Isso reescreve commits, então decida e execute com cuidado.

### 2. Dependências vulneráveis (Alta)
O `npm audit` mostrou falhas em `express@4.21.2` e nas dependências dele: `proxy-addr` (crítica, falsificação de IP), `body-parser`, `path-to-regexp` e `qs` (DoS/ReDoS). `nodemailer@6.10.1` também tinha falhas altas.
**Correção:** `express@^4.22.3`, `nodemailer@^10.6.6` e `nodemon@^3`. Removidos `googleapis` (não usado) e `body-parser` (o Express já inclui o parser de JSON). Resultado: `npm audit --omit=dev` → **0 vulnerabilidades**. Sobram 2 moderadas no `minimatch`, usado pelo `nodemon`, que só roda em desenvolvimento.

### 3. Sem validação no backend (Alta)
`req.body` ia direto para o e-mail, sem checar tipo, tamanho nem formato. Só existia validação no navegador, que é fácil de contornar.
**Correção:** [`backend/src/validation.js`](backend/src/validation.js) agora:
- confere os tipos (strings);
- exige tamanho mínimo e máximo: nome 2–100, mensagem 10–5000, e-mail até 254;
- valida o formato do e-mail;
- remove caracteres de controle;
- descarta campos que não sejam esperados.

Além disso, o corpo da requisição é limitado a 10 KB e só `application/json` é aceito.

**Atualização (10/12/2026):** o plano gratuito do Render bloqueia SMTP de saída (portas 25, 465 e 587), o que travava o envio. O backend passou a usar a API HTTPS do Resend, e o `nodemailer` foi removido. As referências a SMTP abaixo descrevem a auditoria original.

### 4. Sem rate limit (Alta)
Qualquer pessoa podia disparar milhares de e-mails pela sua conta iCloud. Isso enche a caixa de entrada e pode bloquear a conta.
**Correção:**
- limite de 5 envios a cada 15 minutos por IP (configurável);
- campo honeypot (`website`) que bots costumam preencher;
- com `TRUST_PROXY=true`, o IP real do cliente é lido atrás do proxy do Render.

### 5. CORS aberto (Média)
`cors()` sem opções deixava qualquer site chamar a API pelo navegador de quem o visitasse.
**Correção:** só as origens listadas em `ALLOWED_ORIGINS` são aceitas. Lembre que CORS não impede chamadas diretas (curl). Quem protege contra isso são o rate limit e a validação.

### 6. Injeção de cabeçalho (Média)
O e-mail do visitante entrava cru no cabeçalho `Reply-To`. Com `\r\n` no valor, seria possível injetar cabeçalhos como `Bcc:`.
**Correção:**
- quebras de linha em nome e e-mail são rejeitadas;
- o e-mail precisa passar pelo regex;
- o endereço vai no campo `reply_to` do JSON enviado à API do Resend, sem montar cabeçalhos à mão.

### 7. Vazamento em logs (Média)
`console.error(error)` gravava o objeto de erro completo do SMTP, que pode conter dados da conexão e da mensagem.
**Correção:** o log agora registra só `error.code` ou `error.message`. O cliente recebe uma mensagem genérica, sem stack trace (coberto por testes).

### 8. Dados pessoais no CV (Média)
`assets/docs/CV_Vinícius_Mattos.pdf` contém telefone, CEP e e-mail pessoal. Se fosse commitado num repositório público, ficaria exposto e indexável.
**Correção:**
- `assets/docs/` é ignorada via `.git/info/exclude` (regra local, não versionada);
- o site não exibe telefone, endereço nem e-mail: o contato é feito pelo formulário, LinkedIn e GitHub.

Se quiser oferecer o CV para download, publique uma versão sem telefone e endereço.

### 9. Bugs no formulário (Média)
`validaFormulario()` rodava a cada tecla digitada e, a cada vez, adicionava um novo listener de `submit`. Isso gerava risco de envios duplicados e de comportamento inconsistente.
**Correção:**
- um único listener é registrado;
- a validação espelha a do backend;
- erros aparecem por campo;
- o botão fica desabilitado durante o envio;
- há timeout de 20 s;
- as mensagens usam `textContent`, nunca `innerHTML`.

### 10–12. Endurecimento geral (Baixa)
- **Backend:**
  - `X-Powered-By` desativado;
  - envia `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `CSP` e `Cache-Control: no-store`;
  - rotas desconhecidas retornam 404 JSON;
  - `express.static("public")` foi removido;
  - o cliente de envio (API do Resend) é criado uma vez, e não a cada requisição, e cada envio tem timeout de 10 s;
  - o servidor não inicia se faltar `RESEND_API_KEY` ou `EMAIL_TO`.
- **Frontend:**
  - CSP via `<meta>` (`script-src 'self'`, `connect-src` limitado à API);
  - scripts e `onclick` inline foram removidos;
  - W3.CSS (CDN de terceiros) foi removido;
  - links externos com `rel="noopener noreferrer"`.

### 13. SQL injection
Não há banco de dados nem consultas SQL/NoSQL no projeto. Não existe vetor de SQL injection. Se um banco for adicionado no futuro, use apenas consultas parametrizadas ou bind variables e nunca concatene entrada do usuário em SQL.

### 14. Segredos
- O `backend/.env` nunca foi commitado (histórico verificado). `.env` e `.env.*` estão no `.gitignore`; só o `.env.example`, sem valores reais, é versionado.
- A `RESEND_API_KEY` fica só nas variáveis de ambiente do Render e no `.env` local. Se vazar, revogue em resend.com/api-keys e gere outra. A senha de app do iCloud usada antes no SMTP não é mais necessária: revogue-a.
- A URL da API (`portifolio-d35v.onrender.com`) aparece no JavaScript público. Isso é inevitável e não é segredo: a proteção vem do rate limit e da validação.
- Os commits do Git trazem o e-mail do autor. Se preferir não expô-lo, use o e-mail `noreply` do GitHub em `git config user.email`.

## Ações pendentes (fora do código)
1. No Render, definir `ALLOWED_ORIGINS` com a origem exata do site (ex.: `https://usuario.github.io`) e `TRUST_PROXY=true`.
2. Reescrever o histórico do Git para remover a foto com GPS (item 1), se o repositório for público.
3. Opcional: adicionar CAPTCHA (hCaptcha/Turnstile) se o spam continuar mesmo com o honeypot e o rate limit.

## Como reproduzir
```bash
cd backend
npm test                 # 24 testes (validação, configuração, rotas, segurança)
npm audit --omit=dev     # 0 vulnerabilidades
```
