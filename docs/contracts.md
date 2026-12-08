# 📜 LinkHub — Contratos de Dados e APIs

Este documento formaliza as especificações técnicas, contratos TypeScript, schemas de banco de dados e endpoints de API da plataforma, sincronizados com a implementação atual do repositório.

---

## 1. Contrato da Tabela `sections` (PostgreSQL & TypeScript)

A tabela `sections` é a espinha dorsal de todo o conteúdo exibido nas páginas públicas.

### Schema Relacional (PostgreSQL)
```sql
CREATE TABLE public.sections (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  parent_id UUID REFERENCES public.sections(id) ON DELETE CASCADE,
  type TEXT NOT NULL CHECK (type IN ('link', 'header', 'product', 'panel', 'coupon', 'community', 'video', 'text', 'contact')),
  title TEXT NOT NULL,
  subtitle TEXT,
  url TEXT,
  emoji TEXT,
  thumbnail_url TEXT,
  store TEXT,
  layout TEXT CHECK (layout IN ('list', 'grid', 'carousel', 'spotlight')),
  config JSONB NOT NULL DEFAULT '{}'::jsonb,
  starts_at TIMESTAMPTZ,
  ends_at TIMESTAMPTZ,
  sort_order INT NOT NULL DEFAULT 0,
  active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT sections_panel_layout CHECK ((type = 'panel') = (layout IS NOT NULL)),
  CONSTRAINT sections_config_object CHECK (jsonb_typeof(config) = 'object' AND pg_column_size(config) < 8192),
  CONSTRAINT sections_schedule_window CHECK (starts_at IS NULL OR ends_at IS NULL OR ends_at > starts_at),
  CONSTRAINT sections_no_self_parent CHECK (parent_id IS NULL OR parent_id <> id)
);
```

### Tipagem TypeScript (`SectionTypeValue` e `Section`)
```typescript
export type SectionTypeValue =
  | "link" | "header" | "product" | "panel" | "coupon" | "community" | "video" | "text" | "contact";

export type PanelLayoutValue = "list" | "grid" | "carousel" | "spotlight";

export interface Section {
  id: string;
  profile_id: string;
  parent_id: string | null;
  type: SectionTypeValue;
  title: string;
  subtitle: string | null;
  url: string | null;
  emoji: string | null;
  thumbnail_url: string | null;
  store: string | null;
  layout: PanelLayoutValue | null;
  config: Json;
  starts_at: string | null;
  ends_at: string | null;
  sort_order: number;
  active: boolean;
  created_at: string;
}
```

---

## 2. Contratos de Configuração por Bloco (`config JSONB`) e Agendamento

O campo `config` armazena parâmetros específicos de cada formato de bloco, tipados e validados em tempo de execução via `src/lib/blocks/config.ts`:

### A. Produto / Afiliado (`product`)
```typescript
export interface ProductConfig {
  price?: string;      // ex: "R$ 99,90" (máx 30 caracteres)
  oldPrice?: string;   // ex: "R$ 149,90" (máx 30 caracteres)
  badge?: string;      // ex: "-33% OFF" (máx 24 caracteres)
}
```

### B. Cupom de Desconto (`coupon`)
```typescript
export interface CouponConfig {
  code: string;        // Código promocional obrigatório, apenas letras/números/-/_ (máx 40 caracteres)
  discount?: string;   // Texto de desconto opcional (máx 30 caracteres)
  validUntil?: string; // Data ISO formato YYYY-MM-DD (máx 10 caracteres)
}
```

### C. Comunidades & Canais (`community`)
```typescript
export type CommunityPlatform =
  | "discord"
  | "whatsapp"
  | "telegram"
  | "instagram"
  | "youtube"
  | "tiktok"
  | "other";

export interface CommunityConfig {
  platform: CommunityPlatform;
  cta?: string;        // Texto de ação no botão (máx 40 caracteres)
  members?: string;    // Contador informativo (máx 20 caracteres)
}
```

### D. Vídeo (`video`)
```typescript
export interface VideoConfig {
  provider: "youtube" | "tiktok";
  videoId: string;     // ID estrito (YouTube: 11 chars [A-Za-z0-9_-]; TikTok: 8-25 dígitos)
}
```

### E. Texto / Apresentação (`text`)
```typescript
export interface TextConfig {
  markdown: string;    // Texto formatado obrigatório (máx 2.000 caracteres, sanitizado)
}
```

### F. Painel Agrupador (`panel`)
```typescript
export interface PanelConfig {
  showCountdown?: boolean; // Habilita o badge de término se houver ends_at
}
```

### G. Contato & Parcerias (`contact`)
```typescript
export interface ContactConfig {
  email?: string;       // E-mail válido sem ?, & ou # (máx 100 caracteres)
  subject?: string;     // Assunto padrão para links mailto (máx 100 caracteres)
  buttonText?: string;  // Rótulo do botão de ação (máx 40 caracteres)
  description?: string; // Descrição complementar exibida no cartão (máx 200 caracteres)
}
```

- **Regras específicas de `contact`:**
  - `url` é opcional no banco e validada por `validateBlockUrl("contact", raw)` usando `isSafeProfileLink(value, true)` (aceita `https:`, `http:`, `mailto:` e `tel:`).
  - O editor (`BlockEditorForm.tsx`) exige que ao menos `email` ou `url` esteja preenchido; no renderizador público (`BlockRenderer.tsx` / `ContactBlock.tsx`), o bloco não é exibido se ambos estiverem ausentes ou inválidos.
  - Links `mailto:` com assunto e mensagem rápida são gerados por `buildContactMailtoUrl(email, subject, message)` usando `encodeURIComponent` para compatibilidade RFC em clientes móveis/desktop (evitando `+` no lugar de espaços).

### Validação de Janela de Agendamento (`validateScheduleWindow`)
- A função `validateScheduleWindow(startsAt, endsAt)` em `src/lib/blocks/config.ts` espelha a constraint `sections_schedule_window` do PostgreSQL (`starts_at IS NULL OR ends_at IS NULL OR ends_at > starts_at`).
- Quando ambas as datas são informadas e válidas, `endsAt <= startsAt` lança erro amigável no editor antes do envio ao banco.

---

## 3. Contratos de Analytics (`/api/click`, `/api/view` e Retenção)

A telemetria de páginas públicas é dividida em duas tabelas sem IP gravado e sem identificador persistente de visitante: `public.section_clicks` (interações em blocos) e `public.profile_views` (visualizações de perfil).

### A. Cliques e Cópias (`POST /api/click`)

- **Método:** `POST`
- **Caminho:** `/api/click`
- **Headers:** `Content-Type: application/json`

#### Payload de Entrada (Request Body)
```json
{
  "sectionId": "aaaaaaaa-0000-0000-0000-000000000001",
  "kind": "click",
  "referrer": "https://instagram.com"
}
```

| Campo | Tipo | Obrigatório | Descrição |
| :--- | :--- | :--- | :--- |
| `sectionId` | `UUID string` | Sim | Identificador do bloco interagido |
| `kind` | `"click" \| "copy"` | Não | Tipo de interação (padrão: `"click"`) |
| `referrer` | `string \| null` | Não | Origem do visitante; no servidor, `referrerHost()` extrai apenas o hostname (máx 253 chars) |

#### Respostas HTTP
| Código | Significado | Condição |
| :--- | :--- | :--- |
| `204 No Content` | Sucesso | Evento registrado via RPC `track_click` no banco |
| `400 Bad Request` | Inválido | JSON inválido, corpo não-objeto, `sectionId` inválido ou `kind` fora de `"click" \| "copy"` |
| `413 Payload Too Large` | Rejeitado | Corpo excede 1 KiB (`1_024` bytes) |
| `422 Unprocessable` | Rejeitado | Bloco não publicado ou inexistente na RPC `track_click` |
| `429 Too Many Requests` | Rate limit | Mais de 60 requisições por minuto por IP no processo ativo; limite best-effort em memória, não distribuído |

### B. Visualizações de Perfil (`public.profile_views` e `POST /api/view`)

#### Schema Relacional (`public.profile_views`)
```sql
CREATE TABLE public.profile_views (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  profile_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  referrer_host TEXT CHECK (char_length(referrer_host) <= 253),
  device TEXT CHECK (device IN ('mobile', 'desktop', 'tablet')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
```

- **RLS e Permissões:** apenas o dono (`profile_id = auth.uid()`) tem `SELECT` (`authenticated`); `PUBLIC`, `anon` e `authenticated` não têm permissão de `INSERT`, `UPDATE` ou `DELETE`.
- **RPC `track_profile_view(p_profile UUID, p_referrer TEXT DEFAULT NULL, p_device TEXT DEFAULT NULL) RETURNS VOID`:** função `SECURITY DEFINER` executável apenas por `service_role`; valida que o perfil existe em `public.profiles` e registra `referrer_host` (até 253 chars) e `device` (`mobile` | `desktop` | `tablet`).

#### Endpoint `POST /api/view`
- **Método:** `POST`
- **Caminho:** `/api/view`
- **Headers:** `Content-Type: application/json`

#### Payload de Entrada (Request Body)
```json
{
  "profileId": "bbbbbbbb-0000-0000-0000-000000000001",
  "referrer": "https://instagram.com"
}
```

| Campo | Tipo | Obrigatório | Descrição |
| :--- | :--- | :--- | :--- |
| `profileId` | `UUID string` | Sim | Identificador do perfil público visualizado |
| `referrer` | `string \| null` | Não | Origem do visitante; no servidor, `referrerHost()` extrai apenas o hostname (máx 253 chars) |

#### Respostas HTTP
| Código | Significado | Condição |
| :--- | :--- | :--- |
| `204 No Content` | Sucesso | Evento registrado via RPC `track_profile_view` no banco |
| `400 Bad Request` | Inválido | JSON inválido, corpo não-objeto ou `profileId` não é UUID válido |
| `413 Payload Too Large` | Rejeitado | Corpo excede 1 KiB (`1_024` bytes) |
| `422 Unprocessable` | Rejeitado | Erro retornado por `track_profile_view` (ex.: perfil inexistente) |
| `429 Too Many Requests` | Rate limit | Mais de 30 requisições por minuto por IP no processo ativo; limite best-effort em memória, não distribuído |

Tanto `track_click` quanto `track_profile_view` só podem ser executadas pelo papel `service_role`; os endpoints validam a entrada, classificam `device` a partir do `User-Agent`, usam o primeiro valor de `x-forwarded-for` apenas transitoriamente em memória para rate limit e nunca expõem a chave privada ao browser.

### C. Retenção de Analytics e Keep-Alive do Supabase

- As funções `prune_expired_section_clicks()` e `prune_expired_profile_views()` removem eventos com `created_at < now() - interval '1 year'` e retornam `BIGINT` com a quantidade apagada de cada tabela.
- Apenas `service_role` pode executá-las. Ambas são acionadas em paralelo por `GET /api/cron/prune-analytics` (03:00 UTC, `runtime = "nodejs"`), protegido por `Authorization: Bearer <CRON_SECRET>`.
  - **Respostas de `/api/cron/prune-analytics`** (sempre com `Cache-Control: no-store`):
    - `200 OK`: `{ "removedClickEvents": number, "removedViewEvents": number, "removedEvents": number }` (onde `removedEvents` é a soma dos dois contadores).
    - `401 Unauthorized`: `{ "error": "Não autorizado" }`.
    - `500 Internal Server Error`: `{ "error": "Não foi possível executar a retenção" }` quando alguma RPC retorna erro.
    - `503 Service Unavailable`: `{ "error": "Serviço de retenção indisponível" }` quando o client de serviço falha ao inicializar.
- Adicionalmente, `GET /api/cron/keep-alive` é executado diariamente (15:00 UTC, `runtime = "nodejs"`) com `Authorization: Bearer <CRON_SECRET>`, consultando `profiles.select("id").limit(1)` via `service_role`.
  - **Respostas de `/api/cron/keep-alive`** (sempre com `Cache-Control: no-store`): `200 OK` (`{ ok: true, checkedAt, sampleCount }`), `401`, `500` ou `503`.
- Ambas as rotinas dependem de `CRON_SECRET` e `SUPABASE_SERVICE_ROLE_KEY` configurados no ambiente de execução (Vercel Cron ou `crontab` em VPS). Nenhum segredo deve ser registrado no repositório.

---

## 4. Contrato de Presets de Conteúdo (`src/lib/blocks/presets.ts`)

```typescript
export interface BlockDraft {
  type: SectionTypeValue;
  title: string;
  subtitle?: string;
  url?: string;
  emoji?: string;
  store?: string;
  layout?: PanelLayoutValue;
  config?: Record<string, unknown>;
  ends_at?: string;
}

export interface Preset {
  id: "affiliate" | "creator" | "business";
  label: string;
  description: string;
  panel: BlockDraft;
  children: BlockDraft[];
}
```

---

## 5. Contrato da Tabela `custom_domains`

```sql
CREATE TABLE public.custom_domains (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id UUID UNIQUE NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  hostname TEXT NOT NULL,
  verification_token TEXT NOT NULL DEFAULT replace(gen_random_uuid()::text, '-', ''),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'active', 'misconfigured')),
  verified_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
```

### RPCs Associadas
- `resolve_custom_domain(p_hostname TEXT) RETURNS TEXT`: Resolve hostname (com ou sem `www`) para o username associado caso o domínio esteja `active`.
- `profile_custom_domain(p_profile UUID) RETURNS TEXT`: Retorna o hostname customizado ativo de um perfil para montagem de URLs canônicas.

---

## 6. Contrato das APIs de Domínios (`/api/domains` e `/api/domains/verify`)

Todas as respostas dos endpoints `/api/domains` e `/api/domains/verify` incluem o header `Cache-Control: no-store`.

### A. Listar / Obter Status (`GET /api/domains`)
- **Autenticação:** Sessão Supabase obrigatória (`401` se ausente/inválida).
- **Resposta (`200 OK`, `Cache-Control: no-store`):**
  ```json
  {
    "domain": {
      "id": "...",
      "hostname": "mauriciootk.com.br",
      "status": "active",
      "verification_token": "..."
    },
    "records": [
      { "type": "TXT", "name": "_linkhub.mauriciootk.com.br", "recordName": "_linkhub", "value": "...", "purpose": "..." },
      { "type": "A", "name": "mauriciootk.com.br", "recordName": "@", "value": "76.76.21.21", "purpose": "...", "note": "..." },
      { "type": "CNAME", "name": "www.mauriciootk.com.br", "recordName": "www", "value": "cname.vercel-dns.com", "purpose": "...", "note": "..." }
    ]
  }
  ```
  Quando o perfil não possui domínio configurado, retorna `{ "domain": null, "records": [] }`.

### B. Cadastrar / Alterar Domínio (`POST /api/domains`)
- **Proteções prévias:** exige `isSameOriginRequest` (`403`), sessão Supabase (`401`) e `NEXT_PUBLIC_CUSTOM_DOMAINS_ENABLED=true` (`403` com `{ "error": "O cadastro de domínios próprios está temporariamente pausado." }` quando desativada).
- **Body:** `{ "hostname": "seunome.com.br" }` (`400` se JSON inválido).
- **Validação de hostname:** `normalizeHostname` + `validateHostname` rejeitam domínios da plataforma (`cadencecode.com.br`, `codecadence.com.br`, `vercel.app`, `vercel.com`, `localhost`), formatos inválidos e normalizam `www.` (`422` se inválido).
- **Conflito cross-tenant:** consulta via `service_role` se já existe outro `profile_id` com o mesmo `hostname` e `status <> 'pending'`; em caso positivo, retorna `409 Conflict` (`"Este domínio já está conectado a outro perfil."`). Retorna `503` se `service_role` estiver indisponível.
- **Substituição de domínio existente:** se o usuário já possuir outro domínio com `status !== "pending"`, executa `removeDomainFromVercelStrict(existing.hostname)` antes de remover a linha anterior; falha na API da Vercel retorna `502 Bad Gateway` sem remover o domínio atual do banco.

### C. Desconectar Domínio (`DELETE /api/domains`)
- **Proteções prévias:** exige `isSameOriginRequest` (`403`) e sessão Supabase (`401`). Funciona mesmo com `NEXT_PUBLIC_CUSTOM_DOMAINS_ENABLED=false` para permitir que usuários com domínio legado o desconectem.
- **Remoção estrita:** se o domínio tiver `status !== "pending"`, chama `removeDomainFromVercelStrict(existing.hostname)` antes de apagar a linha no banco; falha na Vercel retorna `502 Bad Gateway` sem remover o registro do Supabase.
- **Resposta (`200 OK`):** `{ "success": true }`.

### D. Verificar Propriedade e Apontamento (`POST /api/domains/verify`)
- **Proteções prévias:** exige `isSameOriginRequest` (`403`), sessão Supabase (`401`) e `NEXT_PUBLIC_CUSTOM_DOMAINS_ENABLED=true` (`403` com `{ "error": "A verificação de novos domínios está temporariamente pausada." }` quando desativada).
- **Pré-condição:** se não houver registro em `custom_domains` para o usuário, retorna `404`.
- **Etapas:**
  1. Executa consulta DNS TXT em `_linkhub.<hostname>`. Se o `verification_token` não constar, retorna `200 OK` com `{ verified: false, status: "pending", message, records }`.
  2. Com TXT comprovado, registra apex (`hostname`) e redirect `www` (`www.<hostname>` -> apex) na Vercel via `addDomainToVercel`. Se a integração Vercel falhar, retorna `502 Bad Gateway` estrito sem gravar ou forjar status `active`/`misconfigured` no banco.
  3. Consulta `checkVercelDomain(hostname)` e atualiza `status` (`"active"` ou `"misconfigured"`) e `verified_at` via `service_role` (`503` se indisponível, `500` se falha no banco), retornando `{ verified: true, status, domain, message, records }`.

---

## 7. Conta, Elegibilidade e Ciclo de Vida

### Declaração 18+ (`POST /api/account/age-declaration`)
- Exige sessão Supabase e requisição same-origin (`isSameOriginRequest`).
- Rejeita corpos acima de 1 KiB.
- Body: `{ "accepted": true, "policyVersion": "2026-11-24" }`.
- O servidor grava somente o identificador da conta, a versão do texto e o horário da declaração em `adult_declarations`; o browser não tem permissão para escrever nessa tabela.
- A política de `INSERT` em `profiles` exige uma declaração existente. Ela registra uma autodeclaração, não verifica a idade real.

### Exportação (`GET /api/account/export`)
- Exige sessão (`401`), perfil existente (`404`, `500` em falha de consulta) e `service_role` disponível para ler `adult_declarations` (`503` se indisponível).
- Exporta apenas dados do usuário autenticado: `exportedAt`, `account`, `adultDeclaration`, `profile`, `socials`, `theme`, `sections`, `meta`, `customDomain`, `analyticsEvents` (`section_clicks`) e `profileViews` (`profile_views`).
- Pagina `section_clicks` e `profile_views` em lotes de `500` registros; para `profile_views`, aplica fallback seguro (`ignoreMissingTable: true` tratando códigos `42P01` e `PGRST205` como lista vazia) caso o ambiente ainda não tenha a migration aplicada.
- Responde como arquivo JSON (`Content-Disposition: attachment; filename="linkhub-dados-YYYY-MM-DD.json"`) com `Cache-Control: private, no-store` e `X-Content-Type-Options: nosniff`.

### Exclusão Irreversível (`DELETE /api/account`)
- Exige sessão (`401`), origem same-origin (`403`) e body `{ "confirmation": "EXCLUIR" }` (`400` se inválido, `413` se exceder 256 bytes).
- O servidor usa `SUPABASE_SERVICE_ROLE_KEY` apenas no runtime servidor.
- Ordem de remoção antes de excluir o usuário no Supabase Auth:
  1. Se houver domínio em `custom_domains`, chama `removeDomainFromVercelStrict(hostname)` (`502` se falhar).
  2. Lista recursivamente e remove todos os objetos na pasta `${user.id}` em ambos os buckets de Storage: `"avatars"` e `"block-media"` (tolerando erro `"bucket not found"` apenas para `"block-media"` em ambientes sem a migration; outras falhas retornam `503` antes de excluir a conta).
  3. Exclui o usuário Auth via `admin.auth.admin.deleteUser(user.id)` (`500` se falhar) e invalida o cache ISR do perfil com `revalidatePath('/' + profile.username)`.
- A FK em `profiles` remove por cascata perfil, conteúdo, métricas (`section_clicks` e `profile_views`), domínio e declaração. Backups e logs dos provedores seguem prazos próprios não confirmados.

---

## 8. Saúde Operacional, Proxy e Feature Flags

### Liveness Probe (`GET /api/health`)
- **Arquivo:** `src/app/api/health/route.ts`
- **Resposta (`200 OK`):** `{ "ok": true }` com header `Cache-Control: no-store`.
- Não consulta Supabase nem Auth; usado pelo `HEALTHCHECK` do container Docker e probes de reverse proxy (Caddy/Nginx).

### Roteamento por Host e Loopback (`src/proxy.ts`)
- Identifica o host via `x-forwarded-host` ou `host` e compara contra `PLATFORM_HOSTS` (padrão `DEFAULT_PLATFORM_HOSTS`: `links.cadencecode.com.br`, `localhost`, `127.0.0.1`, `*.vercel.app`).
- **Exceção de loopback operacional:** chamadas com host `127.0.0.1` ou `localhost` para `/api/health` ou `/api/cron/*` seguem diretamente para `updateSession()` sem entrar em `handleCustomDomain()`, mesmo quando `PLATFORM_HOSTS` lista apenas domínios públicos externos.
- Hosts não listados em `PLATFORM_HOSTS` seguem para `handleCustomDomain(request, host)`.

### Feature Flags

| Variável | Helper | Padrão e Comportamento |
| :--- | :--- | :--- |
| `NEXT_PUBLIC_SIGNUPS_OPEN` | `areSignupsOpen()` (`src/lib/account/signups.ts`) | **Padrão aberto** (`!== "false"`): cadastros via Google OAuth liberados. Quando `"false"`, `/callback` e `/register` redirecionam contas novas sem perfil para `/login?error=signups_closed`, e `/` + `/login` exibem acesso restrito. |
| `NEXT_PUBLIC_CUSTOM_DOMAINS_ENABLED` | `areCustomDomainsEnabled()` (`src/lib/domains/feature-flag.ts`) | **Padrão fail-closed** (`=== "true"`): quando `false`, `POST /api/domains` e `POST /api/domains/verify` retornam HTTP `403` (`Cache-Control: no-store`); UI oculta o onboarding para novos domínios, mantendo `GET`/`DELETE` e domínios já ativos funcionando. |
