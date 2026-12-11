# Portfólio — Vinícius Mattos

Site profissional de **Vinícius Mattos**, Analista de Sistemas pós-graduado em Engenharia de Software, com mais de 6 anos de experiência em TI.

O site apresenta, em uma única página:

- **Sobre:** perfil profissional, com atuação em C#, ASP.NET Core, Node.js, VB6 e Oracle PL/SQL e estudos em IA generativa (LLMs e Ollama);
- **Experiência:** linha do tempo da York (Analista de Sistemas Pleno), da Senior Sistemas (Software Developer), da DNAXIS (Desenvolvedor Full Stack e Técnico de Suporte) e da MicroPro (Professor de Desenho Técnico);
- **Competências:** back-end, banco de dados e relatórios, front-end, cloud e IA;
- **Formação:** pós-graduação em Engenharia de Software (PUC Minas), bacharelado em Ciência da Computação (Cruzeiro do Sul / CEUNSP) e idiomas;
- **Contato:** formulário que envia a mensagem por e-mail, além de links para LinkedIn e GitHub.

## Estrutura

```
index.html          Página única
assets/css/         Estilos (variables.css guarda a paleta de cores)
assets/js/          Validação e envio do formulário, menu e botão "voltar ao topo"
assets/img/         Favicon e foto (sem metadados EXIF)
backend/            API Node.js/Express que envia o formulário por e-mail
SECURITY-AUDIT.md   Auditoria de segurança e ações pendentes
```

## Executando

**Frontend:** arquivos estáticos. Abra o `index.html` ou sirva a pasta com qualquer servidor estático (ex.: a extensão Live Server, na porta 5500). Em `localhost`, o formulário envia para `http://localhost:3000`. Fora dele, envia para o backend publicado no Render.

**Backend:**

```bash
cd backend
cp .env.example .env    # preencha RESEND_API_KEY, EMAIL_TO e ALLOWED_ORIGINS
npm install
npm run dev             # ou: npm start
npm test                # testes unitários (node:test)
```

| Variável | Descrição |
|----------|-----------|
| `RESEND_API_KEY` | Chave da API do [Resend](https://resend.com), usada no envio — **obrigatória** |
| `EMAIL_TO` | Destinatário; sem domínio verificado no Resend, deve ser o e-mail da conta Resend — **obrigatória** |
| `EMAIL_FROM` | Remetente (padrão: `Portfólio <onboarding@resend.dev>`) |
| `ALLOWED_ORIGINS` | Origens liberadas no CORS, separadas por vírgula |
| `TRUST_PROXY` | `true` atrás de proxy (Render) |
| `RATE_LIMIT_MAX` / `RATE_LIMIT_WINDOW_MS` | Envios por IP por janela (padrão: 5 / 15 min) |

## Licença

GPL-3.0 — ver [LICENSE](LICENSE).
