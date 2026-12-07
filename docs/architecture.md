# 🏛️ LinkHub — Arquitetura de Software

Este documento descreve a arquitetura técnica, fluxo de dados e decisões de design do **LinkHub**, sincronizados com a implementação atual do repositório.

---

## 1. Visão Geral C4 (Diagrama de Contêineres)

```mermaid
flowchart TD
    Visitante([Visitante da Web])
    Criador([Criador / Administrador])

    subgraph LinkHub ["Plataforma LinkHub (Next.js 16)"]
        PublicApp["SSR Public Pages (/@username)"]
        Dashboard["Dashboard Administrativo (/dashboard)"]
        AnalyticsAPI["Analytics Routes (/api/click, /api/view)"]
        AccountAPI["Account APIs (declaration, export, delete)"]
        OpsAPI["Health & Cron APIs (/api/health, /api/cron/*)"]
        Middleware["Session & Proxy (src/proxy.ts)"]
    end

    subgraph Supabase ["Supabase Backend (Managed)"]
        PostgreSQL[("PostgreSQL 17 Database\nRLS Ativo")]
        AuthService["Supabase Auth (Magic Link & OAuth)"]
        Storage["Storage (avatars & block-media)"]
    end

    Visitante -->|Acessa perfil (links.cadencecode.com.br/@user ou domínio ativo)| Middleware
    Middleware -->|Host Próprio -> RPC resolve_custom_domain| PublicApp
    Middleware -->|Host Plataforma: Rewrite /@user -> /user| PublicApp
    PublicApp -->|SSR Query (RPC get_public_profile)| PostgreSQL
    PublicApp -->|sendBeacon / keepalive (visitas)| AnalyticsAPI
    PublicApp -->|sendBeacon / keepalive (cliques e cópias)| AnalyticsAPI
    AnalyticsAPI -->|RPCs track_profile_view & track_click| PostgreSQL
    OpsAPI -->|RPCs prune_expired_* & keep-alive| PostgreSQL

    Criador -->|Login / Gerenciamento| Dashboard
    Dashboard -->|Autenticação| AuthService
    Dashboard -->|Autodeclaração 18+ e exportação/exclusão| AccountAPI
    AccountAPI -->|Registro mínimo, exportação e perfil sob RLS| PostgreSQL
    AccountAPI -->|Exclusão de avatars e block-media| Storage
    AccountAPI -->|Exclusão de usuário| AuthService
    Dashboard -->|Upload de Avatar e Mídia de Blocos| Storage
    Dashboard -->|CRUD com RLS por dono| PostgreSQL
```

---

## 2. Fluxo de Vida dos Dados e Camadas

### A. Criação de Conteúdo e Mídia (Dashboard)
1. O criador autentica-se e acessa `/dashboard/links`.
2. Pode escolher um **Modelo Pronto (Preset)** ou criar manualmente blocos/painéis.
3. O `BlockEditorForm` valida os campos no cliente e serializa configurações específicas no formato `Json` (`config JSONB`).
4. Para blocos `link`, `product` e `video`, o editor permite upload direto de miniaturas e capas de vídeo (até 2 MB em JPEG, PNG, WebP ou GIF) para o bucket público `block-media` no Supabase Storage sob a pasta `${auth.uid()}/`, evitando requisições automáticas a servidores de terceiros antes da interação do visitante.
5. A mutação é enviada via Supabase Client (`useLinks.ts`) e protegida por **Row-Level Security (RLS)** — o PostgreSQL valida `auth.uid() = profile_id`.
6. Triggers de banco (`sections_validate_parent`) garantem integridade referencial: painéis só aninham até 1 nível e apenas para o mesmo proprietário.

### B. Renderização Pública (ISR + SSR Dinâmico & Domínios Próprios)
1. O visitante acessa a plataforma:
   - **Via Domínio da Plataforma (`links.cadencecode.com.br/@usuario`):** O proxy (`src/proxy.ts` → `updateSession`) reescreve diretamente a requisição para a rota `src/app/[username]/page.tsx` sem consultar Auth.
   - **Via Domínio Próprio (`seudominio.com.br`):** O `src/proxy.ts` detecta um Host que não pertence a `PLATFORM_HOSTS` (preservando chamadas loopback para `/api/health` e `/api/cron/*`), consulta o cache em memória (60s) ou invoca a RPC `resolve_custom_domain(p_hostname)`. Se ativo, reescreve a raiz `/` para `/{username}`. Tentativas de acessar outras rotas retornam 404, e rotas de dashboard/login são redirecionadas com 308 para a plataforma. O cadastro e a verificação de novos domínios ficam pausados por padrão via `NEXT_PUBLIC_CUSTOM_DOMAINS_ENABLED=false`.
2. O Server Component usa o cliente público anônimo sem cookies (`src/lib/supabase/public.ts`) com ISR (`revalidate = 60`) e `React.cache`, consultando tudo em um único round-trip via RPC `get_public_profile(p_username)`. Alterações no dashboard disparam revalidação sob demanda via `POST /api/revalidate`.
3. **Filtro de Segurança em 2 Níveis:**
   - **Nível 1 (PostgreSQL RLS):** A política `Public sees published sections` retorna apenas registros com `active = true` e cuja janela de agendamento (`starts_at` e `ends_at`) seja válida em relação a `now()`.
   - **Nível 2 (Aplicação):** A função `buildTree()` monta a hierarquia `panel → children`. Se um painel pai estiver oculto ou inativo, seus filhos são automaticamente descartados da renderização.
4. O componente de cliente `ProfilePage.tsx` renderiza a árvore visual aplicando o tema selecionado (`classic`, `minimal`, `bold`, `neon` ou `editorial`) e as variáveis CSS de cor de destaque (`--accent`).
5. A metadata canônica (`generateMetadata`) aponta para o domínio próprio caso esteja ativo, evitando conteúdo duplicado no Google.

### C. Coleta de Métricas (Analytics Assíncrono)
1. **Visualizações de perfil (`/api/view`):** ao montar `ProfilePage.tsx`, `trackProfileView(profile.id)` envia um evento assíncrono via `navigator.sendBeacon("/api/view", payload)` (com fallback `fetch(..., { keepalive: true })`), enviando somente a origem do `document.referrer` (sem path nem query string).
   - O endpoint `src/app/api/view/route.ts` limita o payload a 1 KiB, aplica rate limit best-effort em memória por IP (30 req/min/instância), classifica o dispositivo pelo `User-Agent` (`mobile` | `tablet` | `desktop`) e invoca a RPC `SECURITY DEFINER` `track_profile_view` com `service_role`, gravando em `public.profile_views`.
2. **Cliques e cópias (`/api/click`):** quando o visitante clica em um bloco ou copia código de cupom / e-mail de contato, `trackBlock(sectionId, kind)` envia um evento assíncrono para `/api/click`.
   - O endpoint `src/app/api/click/route.ts` limita o payload a 1 KiB, aplica rate limit best-effort em memória por IP (60 req/min/instância) e invoca a RPC `SECURITY DEFINER` `track_click` com `service_role`, que valida se o bloco está publicado antes de gravar em `public.section_clicks`.
3. A chave pública do browser não pode executar `track_click` nem `track_profile_view`. Nenhuma das tabelas guarda IP ou identificador persistente/cookie de visitante; os endpoints mantêm apenas o primeiro valor de `x-forwarded-for` em memória para rate limiting por instância.
4. **Agregação no dashboard (`/dashboard/analytics`):** `useAnalytics.ts` consulta `section_clicks` e `profile_views` diretamente sob RLS do dono (com fallback seguro para ambientes sem `profile_views`) e calcula visitas, cliques, cópias, CTR, série diária, top referrers e breakdown por dispositivo via `aggregateAnalytics.ts`.
5. **Retenção de 12 meses:** `GET /api/cron/prune-analytics` valida `Authorization: Bearer <CRON_SECRET>` e executa em paralelo `prune_expired_section_clicks()` e `prune_expired_profile_views()` via `service_role`, apagando eventos com mais de um ano.

### D. Elegibilidade, Acesso e Exclusão de Conta
1. O cadastro self-service por Magic Link é controlado pela flag `NEXT_PUBLIC_SIGNUPS_OPEN` (padrão `false`, fail-closed).
2. O onboarding (`/register`) exige autodeclaração 18+. `POST /api/account/age-declaration` registra conta, versão e horário em `adult_declarations` sem coletar data de nascimento ou documento.
3. A tabela privada `adult_declarations` não concede leitura ou escrita ao browser; uma função SQL restrita permite que a política de `profiles` verifique a declaração do usuário autenticado antes de criar perfil.
4. `/dashboard/account` permite exportar dados em JSON (`GET /api/account/export`, incluindo `analyticsEvents` e `profileViews` com fallback seguro caso `profile_views` ainda não exista) e pedir exclusão irreversível (`DELETE /api/account`) com confirmação textual (`"EXCLUIR"`). A API verifica sessão e origem, remove domínio na Vercel quando configurado, apaga recursivamente arquivos dos buckets `avatars` e `block-media` e remove o usuário Supabase; FKs apagam os dados associados por cascata.
5. A autodeclaração não confirma idade real. Páginas públicas continuam acessíveis sem login. Logs e backups dos provedores não são apagados por essa rotina e seus prazos ainda não foram confirmados.

As regiões atuais de Vercel e Supabase e os prazos dos logs dos provedores não foram confirmados. `vercel.json` define `gru1` (São Paulo) para Vercel Functions futuras; isso não torna a CDN global regional nem altera a região do projeto Supabase.

---

## 3. Padrão Block Registry (Extensibilidade de Blocos)

A plataforma utiliza um padrão de registro de blocos desacoplado para evitar condicionais complexas e espalhadas pelo código:

| Tipo | Propósito | Configuração (`config JSONB`) | Renderer Público |
| :--- | :--- | :--- | :--- |
| `link` | Link genérico com ícone ou miniatura | `{}` | `LinkItem.tsx` |
| `product` | Produto de afiliado / recomendação | `{ price, oldPrice, badge }` | `ProductItem.tsx` |
| `coupon` | Cupom de desconto com cópia direta | `{ code, discount, validUntil }` | `CouponBlock.tsx` |
| `community` | Canal ou grupo oficial | `{ platform, cta, members }` | `CommunityBlock.tsx` |
| `video` | Player de vídeo sem trackers bloqueantes | `{ provider, videoId }` | `VideoBlock.tsx` |
| `text` | Apresentação em Markdown sanitizado | `{ markdown }` | `TextBlock.tsx` |
| `contact` | Cartão de contato e parcerias | `{ email, subject, buttonText, description }` | `ContactBlock.tsx` |
| `panel` | Agrupador de múltiplos blocos | `{ showCountdown }` | `PanelBlock.tsx` |
| `header` | Divisor de seção textual | `{}` | `SectionHeader.tsx` |

---

## 4. Estratégia de Isolamento Multi-Tenant

- Todo dado pertence estritamente a um `profile_id` (chave estrangeira referenciando `auth.users(id)`).
- Não há separação física de bancos; o isolamento lógico é garantido de forma transparente pela engine do PostgreSQL via **Row Level Security (RLS)** (incluindo `profiles`, `sections`, `section_clicks`, `profile_views`, `custom_domains` e políticas por pasta `${auth.uid()}` nos buckets `avatars` e `block-media`).
- Testes automatizados em `supabase/tests/dynamic_blocks.sql` validam cenários de tentativa de sequestro de dados entre tenants (*cross-tenant attacks*).

---

## 5. Deploy Standalone em VPS & Saúde Operacional

Além do deploy padrão na Vercel (`vercel.json` com Functions em `gru1` e Vercel Crons), o repositório suporta execução containerizada standalone em VPS Linux, detalhada em [docs/vps-deploy.md](vps-deploy.md):

- **Build condicional (`next.config.ts`):** `output: "standalone"` é ativado somente quando `BUILD_STANDALONE=true` durante o build da imagem no [`Dockerfile`](../Dockerfile), preservando o deploy padrão da Vercel sem alterações. `NEXT_IMAGE_UNOPTIMIZED=true` pode ser usado opcionalmente para desabilitar otimização de imagens no servidor Node.js.
- **Execução local isolada (`docker-compose.vps.yml`):** publica o container em `127.0.0.1:${VPS_APP_PORT:-3010}:3000` atrás de um reverse proxy (Caddy ou Nginx) com SSL da Cloudflare em modo `Full (Strict)` e injeta variáveis `NEXT_PUBLIC_*` (incluindo `NEXT_PUBLIC_SIGNUPS_OPEN` e `NEXT_PUBLIC_CUSTOM_DOMAINS_ENABLED`) em build-time.
- **Roteamento e loopback (`src/proxy.ts`):** `PLATFORM_HOSTS` define os hosts servidos como plataforma; chamadas locais (`127.0.0.1` / `localhost`) para `/api/health` e `/api/cron/*` ignoram a resolução de domínio customizado mesmo quando `PLATFORM_HOSTS` lista apenas domínios públicos.
- **Healthcheck (`GET /api/health`):** retorna HTTP `200` com `{"ok":true}` e `Cache-Control: no-store` sem consultar banco ou Auth, atendendo ao `HEALTHCHECK` do Docker e ao upstream check do proxy.
- **Crons em VPS:** o `crontab` do host substitui os Vercel Crons acionando `GET /api/cron/prune-analytics` (03:00 UTC) e `GET /api/cron/keep-alive` (15:00 UTC) localmente com `Authorization: Bearer $CRON_SECRET`.
