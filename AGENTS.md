<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# 🤖 LinkHub — Guia Operacional para Agentes de IA & Engenheiros

> **Instrução Primária:** Antes de propor alterações, leia [context.md](file:///c:/Users/Mauricio.filho/Documents/GitHub/linkhub-platform/context.md) e os documentos em [docs/](file:///c:/Users/Mauricio.filho/Documents/GitHub/linkhub-platform/docs/). Nunca adivinhe nomes de colunas, tabelas ou variáveis. Respeite sempre as regras de segurança (RLS) e integridade de tipos.

---

## 🏛️ 1. Visão Geral da Arquitetura

LinkHub é uma plataforma multi-tenant de páginas públicas dinâmicas de links, produtos de afiliados, cupons de desconto, canais de comunidade e apresentações profissionais.

- **Frontend & SSR:** [Next.js 16](https://nextjs.org) (App Router com Turbopack), React 19, TypeScript strict mode.
- **Estilização & Design System:** Tailwind CSS v4 + Vanilla CSS Tokens HSL com suporte a temas (Classic, Minimal, Bold, Neon, Editorial).
- **Backend & Banco de Dados:** [Supabase](https://supabase.com) (PostgreSQL 17 com Row-Level Security completo, Auth SSR e Storage de avatares).
- **Analytics:** Eventos de clique/cópia por bloco, sem IP gravado na tabela e sem identificador persistente de visitante. O endpoint usa o IP de forma transitória para limite best-effort; não descreva o tratamento como anonimização absoluta. A retenção-alvo dos eventos é de 12 meses.

---

## 🧭 2. Estrutura de Diretórios Crítica

```
src/
├── app/
│   ├── (auth)/                # Rotas públicas de login e registro
│   ├── (dashboard)/           # Rotas autenticadas protegidas pelo proxy
│   │   ├── dashboard/links/   # Gestão de blocos, painéis, presets e agendamento
│   │   └── dashboard/analytics/# Painel visual de métricas de conversão
│   ├── [username]/            # Página pública com SSR dinâmico e SEO
│   ├── api/click/             # Endpoint anônimo de tracking de cliques e cópias
│   └── globals.css            # Tokens CSS do tema (--bg, --text, --accent, etc.)
├── components/
│   ├── blocks/                # Renderizadores públicos de blocos (Coupon, Community, Panel, etc.)
│   ├── dashboard/blocks/      # Formulários e modais administrativos (BlockEditorForm, PresetModal)
│   └── profile/               # Elementos estáticos do perfil (Avatar, Header, SocialBar, Footer)
├── lib/
│   ├── blocks/                # Núcleo de lógica pura: validação, agendamento, markdown, árvore e presets
│   ├── analytics/             # Utilitário client-side de tracking (trackBlock)
│   ├── supabase/              # Clientes Supabase SSR (client.ts, server.ts, proxy.ts)
│   └── utils/                 # Validação de segurança de URLs (isSafeProfileLink, safeImageSource)
└── types/
    └── database.ts            # Tipagem TypeScript estrita gerada do esquema do Supabase
```

---

## 🛡️ 3. Regras de Ouro e Diretrizes Técnicas

### A. Segurança em Primeiro Lugar (P0)
1. **Row-Level Security (RLS):**
   - NUNCA desative RLS em nenhuma tabela.
   - A tabela `sections` possui política restritiva: visitantes anônimos só visualizam blocos que estejam ativos E dentro da janela de agendamento (`starts_at` no passado e `ends_at` no futuro ou nulos).
2. **Prevenção de XSS:**
   - NUNCA use `dangerouslySetInnerHTML`.
   - Blocos de texto Markdown utilizam o parser sanitizado em [src/lib/blocks/markdown.ts](file:///c:/Users/Mauricio.filho/Documents/GitHub/linkhub-platform/src/lib/blocks/markdown.ts), convertendo tokens em elementos React nativos.
3. **Validação de URLs e Protocolos:**
   - Valide sempre URLs com [isSafeProfileLink](file:///c:/Users/Mauricio.filho/Documents/GitHub/linkhub-platform/src/lib/utils/public-url.ts). Rejeite `javascript:`, data URIs e strings formatadas maliciosamente.
   - Embeds de vídeo são restritos à lista de permissão (YouTube e TikTok) via [parseVideoUrl](file:///c:/Users/Mauricio.filho/Documents/GitHub/linkhub-platform/src/lib/blocks/config.ts).

### B. Extensibilidade de Novos Blocos
Para adicionar um novo tipo de bloco, siga o padrão unificado:
1. Registre o tipo no enum `SectionTypeValue` em [src/types/database.ts](file:///c:/Users/Mauricio.filho/Documents/GitHub/linkhub-platform/src/types/database.ts) e na constraint da migration.
2. Adicione a interface e validador específico em [src/lib/blocks/config.ts](file:///c:/Users/Mauricio.filho/Documents/GitHub/linkhub-platform/src/lib/blocks/config.ts).
3. Crie o componente visual público em `src/components/blocks/`.
4. Plugue o renderizador no [BlockRenderer.tsx](file:///c:/Users/Mauricio.filho/Documents/GitHub/linkhub-platform/src/components/blocks/BlockRenderer.tsx).
5. Adicione os campos no [BlockEditorForm.tsx](file:///c:/Users/Mauricio.filho/Documents/GitHub/linkhub-platform/src/components/dashboard/blocks/BlockEditorForm.tsx).

---

## 🧪 4. Comandos e Quality Gates

Execute sempre estes comandos para validação local antes de finalizar qualquer tarefa:

```bash
# 1. Testes unitários puros (regras de validação, URLs, markdown, árvore e agendamento)
npm run test:unit

# 2. Verificação estática e linter (zero warnings permitidos)
npm run lint

# 3. Build de produção e verificação de tipagem completa do Next.js
npm run build
```

---

## 📚 5. Documentos de Referência

- [context.md](file:///c:/Users/Mauricio.filho/Documents/GitHub/linkhub-platform/context.md) — Visão de negócio, princípios e histórico de decisões.
- [docs/architecture.md](file:///c:/Users/Mauricio.filho/Documents/GitHub/linkhub-platform/docs/architecture.md) — Diagramas e arquitetura técnica detalhada.
- [docs/contracts.md](file:///c:/Users/Mauricio.filho/Documents/GitHub/linkhub-platform/docs/contracts.md) — Contratos de tipos, payloads de API e esquemas de dados.
- [docs/links.md](file:///c:/Users/Mauricio.filho/Documents/GitHub/linkhub-platform/docs/links.md) — Documentações oficiais e links de referência externa.

## 🧭 6. Agentes Especializados do Repositório (Codex)

Os agentes locais ficam em `.codex/agents/`:

- `linkhub_tester` — executa e relata os quality gates e testes relevantes sem alterar o código.
- `business_validator` — avalia problema, utilidade, diferenciação e evidências de demanda; separa fatos de hipóteses.
- `linkhub_pricing` — analisa propostas de planos pagos do LinkHub com fontes atuais e valores em BRL.
- `linkhub_marketing` — define posicionamento honesto, aquisição orgânica de baixo custo e distribuição com base nos recursos reais do produto.
- `linkhub_sales` — conduz prospecção orgânica, abordagem consultiva e onboarding assistido sem promessas fora do escopo atual.
- `linkhub_ops` — apoia rotinas operacionais de baixo custo, saúde de deploy, crons de retenção/keep-alive, feature flags e triagem LGPD sem expor segredos.

A monetização segue **em aberto** em [context.md](context.md). O agente de preços produz recomendações e experimentos; não define planos nem altera o produto. O playbook de lançamento orgânico fica em [docs/growth/playbook-lancamento-microsaas.md](docs/growth/playbook-lancamento-microsaas.md). A skill de descoberta instalada no projeto fica em `.agents/skills/find-skills/SKILL.md`.

As skills locais de trabalho ficam em `.agents/skills/`:

- `linkhub-test` — QA e quality gates do repositório.
- `linkhub-business-validation` — validação de utilidade, concorrência e evidência de demanda.
- `linkhub-pricing` — recomendações de planos pagos com pesquisa de preços em BRL.
- `linkhub-marketing` — posicionamento honesto e aquisição orgânica baseada em capacidades confirmadas no código.
- `linkhub-sales` — abordagem consultiva, roteiros e onboarding assistido (inclusive com cadastros controlados).
- `linkhub-ops` — operação enxuta, checks de saúde/cron, feature flags e triagem de suporte/LGPD.
- `supabase` — orientação para Supabase Auth, MCP, Storage, RLS, APIs e documentação atual.
- `supabase-postgres-best-practices` — revisão de SQL, schema, migrations, RLS e performance Postgres.

Documentos legais estão em `/legal/privacidade`, `/legal/termos` e `/legal/cookies`; o inventário técnico interno fica em [docs/legal/inventario-lgpd-cookies.md](docs/legal/inventario-lgpd-cookies.md). A localização Supabase ativa, a retenção real de logs dos provedores e a ativação de rotinas que dependem de segredos não podem ser presumidas.
O cadastro de criadores exige autodeclaração 18+ sem data de nascimento/documento; o banco rejeita a criação de perfil sem a declaração registrada pelo servidor. A exportação JSON e a exclusão irreversível ficam em `/dashboard/account`; a exclusão usa `SUPABASE_SERVICE_ROLE_KEY` e remove arquivos do Storage e o domínio da Vercel antes de apagar o usuário. Não afirme que a autodeclaração verifica a idade real.
Não declare conformidade integral com LGPD ou ECA Digital sem confirmar a identidade formal do controlador, as bases legais por fluxo, as regiões/transferências dos provedores, a retenção efetiva e a incidência das regras para crianças/adolescentes. Consulte o inventário interno antes de alterar avisos ou cookies.
