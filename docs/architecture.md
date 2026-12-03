# 🏛️ LinkHub — Arquitetura de Software

Este documento descreve a arquitetura técnica, fluxo de dados e decisões de design do **LinkHub**.

---

## 1. Visão Geral C4 (Diagrama de Contêineres)

```mermaid
flowchart TD
    Visitante([Visitante da Web])
    Criador([Criador / Administrador])

    subgraph LinkHub ["Plataforma LinkHub (Next.js 16)"]
        PublicApp["SSR Public Pages (/@username)"]
        Dashboard["Dashboard Administrativo (/dashboard)"]
        AnalyticsAPI["Analytics Route (/api/click)"]
        AccountAPI["Account APIs (declaration, export, delete)"]
        Middleware["Session & Proxy (proxy.ts)"]
    end

    subgraph Supabase ["Supabase Backend (Managed)"]
        PostgreSQL[("PostgreSQL 17 Database\nRLS Ativo")]
        AuthService["Supabase Auth (Magic Link & OAuth)"]
        Storage["Storage (Avatars Bucket)"]
    end

    Visitante -->|Acessa perfil (links.cadencecode.com.br/@user ou seudominio.com.br)| Middleware
    Middleware -->|Host Próprio -> RPC resolve_custom_domain| PublicApp
    Middleware -->|Host Plataforma: Rewrite /@user -> /user| PublicApp
    PublicApp -->|SSR Query (RLS restrito)| PostgreSQL
    PublicApp -->|sendBeacon (cliques / cupons)| AnalyticsAPI
    AnalyticsAPI -->|RPC track_click| PostgreSQL

    Criador -->|Login / Gerenciamento| Dashboard
    Dashboard -->|Autenticação| AuthService
    Dashboard -->|Autodeclaração 18+ e exportação/exclusão| AccountAPI
    AccountAPI -->|Registro mínimo e perfil sob RLS| PostgreSQL
    AccountAPI -->|Exclusão de avatar| Storage
    AccountAPI -->|Exclusão de usuário| AuthService
    Dashboard -->|Upload de Avatar| Storage
    Dashboard -->|CRUD com RLS por dono| PostgreSQL
```

---

## 2. Fluxo de Vida dos Dados e Camadas

### A. Criação de Conteúdo (Dashboard)
1. O criador autentica-se e acessa `/dashboard/links`.
2. Pode escolher um **Modelo Pronto (Preset)** ou criar manualmente blocos/painéis.
3. O `BlockEditorForm` valida os campos no cliente e serializa configurações específicas no formato `Json` (`config JSONB`).
4. A mutação é enviada via Supabase Client (`useLinks.ts`) e protegida por **Row-Level Security (RLS)** — o PostgreSQL valida `auth.uid() = profile_id`.
5. Triggers de banco (`sections_validate_parent`) garantem integridade referencial: painéis só aninham até 1 nível e apenas para o mesmo proprietário.

### B. Renderização Pública (ISR + SSR Dinâmico & Domínios Próprios)
1. O visitante acessa a plataforma:
   - **Via Domínio da Plataforma (`links.cadencecode.com.br/@usuario`):** O middleware `proxy.ts` reescreve diretamente a requisição para a rota `src/app/[username]/page.tsx` sem consultar Auth.
   - **Via Domínio Próprio (`seudominio.com.br`):** O `proxy.ts` detecta um Host que não pertence à plataforma, consulta o cache em memória (60s) ou invoca a RPC `resolve_custom_domain(p_hostname)`. Se ativo, reescreve a raiz `/` para `/{username}`. Tentativas de acessar outras rotas retornam 404, e rotas de dashboard/login são redirecionadas com 308 para a plataforma.
2. O Server Component usa o cliente público anônimo sem cookies (`src/lib/supabase/public.ts`) com ISR (`revalidate = 60`) e `React.cache`, consultando tudo em um único round-trip via RPC `get_public_profile(p_username)`. Alterações no dashboard disparam revalidação sob demanda via `POST /api/revalidate`.
3. **Filtro de Segurança em 2 Níveis:**
   - **Nível 1 (PostgreSQL RLS):** A política `Public sees published sections` retorna apenas registros com `active = true` e cuja janela de agendamento (`starts_at` e `ends_at`) seja válida em relação a `now()`.
   - **Nível 2 (Aplicação):** A função `buildTree()` monta a hierarquia `panel → children`. Se um painel pai estiver oculto ou inativo, seus filhos são automaticamente descartados da renderização.
4. O componente de cliente `ProfilePage.tsx` renderiza a árvore visual aplicando o tema selecionado (`classic`, `minimal`, `bold`, `neon` ou `editorial`) e as variáveis CSS de cor de destaque (`--accent`).
5. A metadata canônica (`generateMetadata`) aponta para o domínio próprio caso esteja ativo, evitando conteúdo duplicado no Google.

### C. Coleta de Métricas (Analytics Assíncrono)
1. Quando o visitante clica em um link de produto ou copia um código de cupom:
   - A função `trackBlock(sectionId, kind)` emite um evento via `navigator.sendBeacon("/api/click", payload)`.
   - Por utilizar `sendBeacon`, a requisição não bloqueia nem atrasa a navegação imediata do usuário.
2. A API em `/api/click/route.ts` limita o payload, aplica rate limiting best-effort em memória por IP e invoca a função RPC PostgreSQL `track_click` com a chave de serviço no servidor. A chave pública do browser não pode executar essa RPC diretamente.
3. A função `track_click` é `SECURITY DEFINER` e valida no banco se o bloco está de fato publicado antes de registrar o evento na tabela `section_clicks`.
4. Os dados agregados são expostos ao dono do perfil através da view `section_click_stats`. A tabela não guarda IP nem identificador de cookie; o endpoint mantém o primeiro valor de `x-forwarded-for` em memória para o rate limit.
5. A função restrita `prune_expired_section_clicks` apaga eventos com mais de um ano. Vercel Cron chama `/api/cron/prune-analytics` diariamente; a rota valida `CRON_SECRET` e executa a função com a chave de serviço. A rotina só funciona em produção depois de configurar esse segredo e implantar a versão.

### D. Elegibilidade e exclusão de conta
1. O onboarding exige autodeclaração 18+. Uma rota autenticada registra conta, versão e horário sem coletar data de nascimento ou documento.
2. A tabela privada `adult_declarations` não concede leitura ou escrita ao browser; uma função SQL restrita permite que a política de `profiles` verifique a declaração do usuário autenticado antes de criar perfil.
3. `/dashboard/account` permite exportar dados em JSON e pedir exclusão irreversível com confirmação textual. A API verifica a sessão e a origem, limpa avatar e domínio externo quando possível e remove o usuário Supabase; FKs apagam os dados associados.
4. A autodeclaração não confirma idade real. Páginas públicas continuam acessíveis sem login. Logs e backups dos provedores não são apagados por essa rotina e seus prazos ainda não foram confirmados.

As regiões atuais de Vercel e Supabase e os prazos dos logs dos provedores não foram confirmados. `vercel.json` define `gru1` (São Paulo) para Vercel Functions futuras; isso não torna a CDN global regional nem altera a região do projeto Supabase.

---

## 3. Padrão Block Registry (Extensibilidade de Blocos)

A plataforma utiliza um padrão de registro de blocos desacoplado para evitar condicionais complexas e espalhadas pelo código:

| Tipo | Propósito | Configuração (`config JSONB`) | Renderer Público |
| :--- | :--- | :--- | :--- |
| `link` | Link genérico com ícone | `{}` | `LinkItem.tsx` |
| `product` | Produto de afiliado / recomendação | `{ price, oldPrice, badge }` | `ProductItem.tsx` |
| `coupon` | Cupom de desconto com cópia direta | `{ code, discount, validUntil }` | `CouponBlock.tsx` |
| `community` | Canal ou grupo oficial | `{ platform, cta, members }` | `CommunityBlock.tsx` |
| `video` | Player de vídeo sem trackers bloqueantes | `{ provider, videoId }` | `VideoBlock.tsx` |
| `text` | Apresentação em Markdown sanitizado | `{ markdown }` | `TextBlock.tsx` |
| `panel` | Agrupador de múltiplos blocos | `{ showCountdown }` | `PanelBlock.tsx` |
| `header` | Divisor de seção textual | `{}` | `SectionHeader.tsx` |

---

## 4. Estratégia de Isolamento Multi-Tenant

- Todo dado pertence estritamente a um `profile_id` (chave estrangeira referenciando `auth.users(id)`).
- Não há separação física de bancos; o isolamento lógico é garantido de forma transparente pela engine do PostgreSQL via **Row Level Security (RLS)**.
- Testes automatizados em `supabase/tests/dynamic_blocks.sql` validam cenários de tentativa de sequestro de dados entre tenants (*cross-tenant attacks*).
