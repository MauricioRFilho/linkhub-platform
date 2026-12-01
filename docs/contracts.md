# 📜 LinkHub — Contratos de Dados e APIs

Este documento formaliza as especificações técnicas, contratos TypeScript, schemas de banco de dados e endpoints de API da plataforma.

---

## 1. Contrato da Tabela `sections` (PostgreSQL & TypeScript)

A tabela `sections` é a espinha dorsal de todo o conteúdo exibido nas páginas públicas.

### Schema Relacional (PostgreSQL)
```sql
CREATE TABLE public.sections (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  parent_id UUID REFERENCES public.sections(id) ON DELETE CASCADE,
  type TEXT NOT NULL CHECK (type IN ('link', 'header', 'product', 'panel', 'coupon', 'community', 'video', 'text')),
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
  CONSTRAINT panel_layout CHECK ((type = 'panel') = (layout IS NOT NULL)),
  CONSTRAINT schedule_window CHECK (starts_at IS NULL OR ends_at IS NULL OR ends_at > starts_at),
  CONSTRAINT no_self_parent CHECK (parent_id IS NULL OR parent_id <> id)
);
```

### Tipagem TypeScript (`Section`)
```typescript
export interface Section {
  id: string;
  profile_id: string;
  parent_id: string | null;
  type: "link" | "header" | "product" | "panel" | "coupon" | "community" | "video" | "text";
  title: string;
  subtitle: string | null;
  url: string | null;
  emoji: string | null;
  thumbnail_url: string | null;
  store: string | null;
  layout: "list" | "grid" | "carousel" | "spotlight" | null;
  config: Json;
  starts_at: string | null;
  ends_at: string | null;
  sort_order: number;
  active: boolean;
  created_at: string;
}
```

---

## 2. Contratos de Configuração por Bloco (`config JSONB`)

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
  code: string;        // Código promocional alfanumérico obrigatório (ex: "PROMO10")
  discount?: string;   // Texto de desconto opcional (ex: "10% OFF")
  validUntil?: string; // Data ISO formato YYYY-MM-DD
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
  cta?: string;        // Texto de ação no botão (ex: "Entrar no grupo")
  members?: string;    // Contador informativo (ex: "+1.500 membros")
}
```

### D. Vídeo (`video`)
```typescript
export interface VideoConfig {
  provider: "youtube" | "tiktok";
  videoId: string;     // ID alfanumérico estrito do vídeo
}
```

### E. Texto / Apresentação (`text`)
```typescript
export interface TextConfig {
  markdown: string;    // Texto formatado (máx 2.000 caracteres, sanitizado)
}
```

### F. Painel Agrupador (`panel`)
```typescript
export interface PanelConfig {
  showCountdown?: boolean; // Habilita o badge de término se houver ends_at
}
```

---

## 3. Contrato da API de Analytics (`/api/click`)

Endpoint assíncrono para telemetria de cliques em blocos e cópias de cupom.

- **Método:** `POST`
- **Caminho:** `/api/click`
- **Headers:** `Content-Type: application/json`

### Payload de Entrada (Request Body)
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
| `referrer` | `string \| null` | Não | Origem da página que encaminhou o visitante; enviada como origem/host sem caminho nem query string |

### Respostas HTTP
| Código | Significado | Condição |
| :--- | :--- | :--- |
| `204 No Content` | Sucesso | Evento registrado via RPC no banco |
| `400 Bad Request` | Inválido | Formato de UUID ou JSON inválido |
| `413 Payload Too Large` | Rejeitado | Corpo excede 1 KiB |
| `422 Unprocessable` | Rejeitado | Bloco não publicado ou inexistente |
| `429 Too Many Requests` | Rate limit | Mais de 60 requisições por minuto por IP no processo ativo; limite best-effort, não distribuído |

`track_click` só pode ser executada pelo papel `service_role`; o endpoint servidor valida a entrada e usa a chave privada, que nunca é enviada ao browser.

### Retenção de analytics e keep-alive do Supabase

- A função `prune_expired_section_clicks()` remove eventos com `created_at` anterior a `now() - interval '1 year'` e retorna a quantidade apagada.
- Apenas `service_role` pode executá-la. Ela é chamada diariamente por `GET /api/cron/prune-analytics` (03:00 UTC), protegido pelo header `Authorization: Bearer <CRON_SECRET>`.
- Adicionalmente, `GET /api/cron/keep-alive` é executado diariamente (15:00 UTC) com o mesmo header `Authorization: Bearer <CRON_SECRET>`, realizando uma consulta leve (`SELECT id FROM profiles LIMIT 1`) via `service_role` para manter o projeto Supabase ativo mesmo em dias sem tráfego orgânico.
- Ambas as rotinas dependem de `CRON_SECRET` e `SUPABASE_SERVICE_ROLE_KEY` configurados no ambiente de produção. Nenhum segredo deve ser registrado no repositório.
- O horário configurado para `prune-analytics` é 03:00 UTC (meia-noite em Brasília) e para `keep-alive` é 15:00 UTC (12:00 em Brasília).

---

## 4. Contrato de Presets de Conteúdo (`src/lib/blocks/presets.ts`)

```typescript
export interface Preset {
  id: "affiliate" | "creator" | "business";
  label: string;
  description: string;
  panel: {
    type: "panel";
    title: string;
    layout: "spotlight" | "grid" | "carousel" | "list";
    config: Record<string, unknown>;
    ends_at?: string;
  };
  children: Array<{
    type: SectionTypeValue;
    title: string;
    subtitle?: string;
    url?: string;
    emoji?: string;
    store?: string;
    config?: Record<string, unknown>;
  }>;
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

## 6. Contrato das APIs de Domínios (`/api/domains`)

### A. Listar / Obter Status (`GET /api/domains`)
- **Autenticação:** Sessão Supabase obrigatória.
- **Resposta:**
  ```json
  {
    "domain": {
      "id": "...",
      "hostname": "mauriciootk.com.br",
      "status": "active",
      "verification_token": "..."
    },
    "records": [
      { "type": "TXT", "name": "_linkhub.mauriciootk.com.br", "value": "..." },
      { "type": "A", "name": "@", "value": "76.76.21.21" },
      { "type": "CNAME", "name": "www", "value": "cname.vercel-dns.com" }
    ]
  }
  ```

### B. Cadastrar / Alterar Domínio (`POST /api/domains`)
- **Body:** `{ "hostname": "seunome.com.br" }`
- **Validação:** Rejeita domínios da plataforma (`cadencecode.com.br`, `vercel.app`), formatos inválidos e subdomínio `www` no cadastro inicial.

### C. Verificar Propriedade e Apontamento (`POST /api/domains/verify`)
- Executa consulta DNS TXT `_linkhub.<hostname>`.
- Registra domínio na Vercel (apex + redirect de www).
- Atualiza status para `active` ou `misconfigured` via service role.

---

## 7. Conta, elegibilidade e ciclo de vida

### Declaração 18+ (`POST /api/account/age-declaration`)
- Exige sessão Supabase e requisição same-origin.
- Rejeita corpos acima de 1 KiB.
- Body: `{ "accepted": true, "policyVersion": "2026-11-24" }`.
- O servidor grava somente o identificador da conta, a versão do texto e o horário da declaração em `adult_declarations`; o browser não tem permissão para escrever nessa tabela.
- A política de `INSERT` em `profiles` exige uma declaração existente. Ela registra uma autodeclaração, não verifica a idade real.

### Exportação (`GET /api/account/export`)
- Exige sessão e exporta apenas dados do usuário autenticado: conta, perfil, redes, tema, blocos, metadados, domínio, declaração 18+ e eventos de analytics associados.
- Responde como arquivo JSON com `Cache-Control: private, no-store`.

### Exclusão irreversível (`DELETE /api/account`)
- Exige sessão, origem same-origin e body `{ "confirmation": "EXCLUIR" }`.
- Rejeita corpos acima de 256 bytes.
- O servidor usa `SUPABASE_SERVICE_ROLE_KEY` apenas no runtime servidor. Tenta remover o domínio e alias `www` da Vercel quando há projeto configurado, apaga arquivos do diretório de avatar do usuário e então exclui o usuário Auth.
- A FK em `profiles` remove por cascata perfil, conteúdo, métricas e declaração. O usuário deve exportar os dados antes; a exclusão não pode ser desfeita. Backups e logs dos provedores seguem prazos próprios não confirmados.
- Falhas na remoção de domínio ou arquivos interrompem o processo antes da exclusão da conta; falhas entre provedores podem deixar uma limpeza parcial, que deve ser tentada novamente.
