# Playbook de Lançamento Micro-SaaS — LinkHub (Orçamento Mínimo / Zero)

**Atualizado em:** 07/12/2026  
**Base documental:** [context.md](../../context.md) · [Avaliação inicial de negócio](../product/avaliacao-inicial-de-negocio.md) · [Inventário LGPD/Cookies](../legal/inventario-lgpd-cookies.md)  
**Agentes de execução:** `linkhub_marketing`, `linkhub_sales`, `linkhub_ops`

> **Princípio de rigor:** este playbook distingue **fatos verificados no repositório** de **hipóteses e critérios propostos de execução**. Nenhuma métrica aqui citada representa tração ou conversão já observada em produção; monetização e multi-membro seguem **em aberto** em `context.md`.

---

## 1. Escopo e Foco Atual do Produto

### O que está implementado e pronto para distribuição (fatos verificados)
- **Página pública no domínio da plataforma:** `https://links.cadencecode.com.br/@usuario` com SSR/ISR (`revalidate = 60`), SEO por perfil e acesso gratuito para visitantes sem login.
- **Núcleo de conversão e apresentação (9 blocos em `src/types/database.ts`):**
  - `link`: links gerais com miniatura ou emoji.
  - `product`: vitrine de catálogo/afiliado com preço `De / Por`, selo promocional (`badge`), loja de origem e imagem (`block-media`).
  - `coupon`: código promocional copiável em 1 clique com validade opcional (`validUntil`) e link para a loja.
  - `community`: canais em WhatsApp, Discord, Telegram, Instagram, YouTube, TikTok ou outro, com CTA e contagem informativa de membros.
  - `contact`: cartão profissional/parcerias com cópia de e-mail em 1 clique, mensagem rápida em `mailto:` e/ou link externo alternativo.
  - `video`: embed de YouTube/TikTok com carregamento sob demanda (capa local em `block-media` e aviso explícito antes de carregar o provedor).
  - `text` e `header`: apresentação em Markdown sanitizado (sem HTML cru) e divisores de seção.
  - `panel`: agrupador em 4 layouts (`spotlight`, `grid`, `carousel`, `list`), agendamento (`starts_at` / `ends_at`) e contagem regressiva opcional.
- **Personalização e ativação rápida:** 5 temas (`classic`, `minimal`, `bold`, `neon`, `editorial`) em modo claro ou escuro, cor de destaque (`--accent`), upload direto de avatares (`avatars`) e imagens de bloco (`block-media`, até 2 MB), e 3 presets em 1 clique (`affiliate`, `creator`, `business`).
- **Analytics enxuto no painel (`/dashboard/analytics`):** visitas (`profile_views`), cliques e cópias por bloco (`section_clicks`), CTR, série diária (`7d`, `30d`, `90d`, `Tudo`), principais origens (`referrer_host`) e classe de dispositivo (`mobile`, `desktop`, `tablet`), sem gravar IP ou identificador persistente de visitante nas tabelas.

### O que está em pausa ou fora do escopo atual (não prometer)
- **Domínios próprios self-service em hold:** `NEXT_PUBLIC_CUSTOM_DOMAINS_ENABLED` tem padrão `false` (retorna `403` em `POST /api/domains` e `POST /api/domains/verify` e oculta o onboarding para contas sem domínio). Domínios já ativos continuam resolvendo, mas a oferta para novos usuários é exclusivamente `links.cadencecode.com.br/@usuario`.
- **Cadastros públicos controlados:** `NEXT_PUBLIC_SIGNUPS_OPEN` tem padrão `false` (Magic Link não cria novos usuários automaticamente). Enquanto permanecer `false`, novos criadores entram por **convite controlado / onboarding assistido** — respeitando também a exigência obrigatória de autodeclaração 18+ em `/register`.
- **Monetização e multi-membro em aberto:** conforme `context.md` e `docs/product/avaliacao-inicial-de-negocio.md`, não há checkout, planos pagos, entitlements, gateway de pagamento ou gestão de equipe implementados.

### Recorte de público prioritário nesta etapa (hipótese de foco)
Com base nos públicos definidos em `context.md`, priorizar no início dois perfis onde os blocos já existentes substituem múltiplas ferramentas sem exigir domínio próprio imediato:
1. **Criadores e afiliados brasileiros** que divulgam ofertas semanais, cupons copiáveis e grupos de ofertas (WhatsApp/Telegram/Discord).
2. **Profissionais independentes e pequenos negócios locais/digitais** que precisam reunir catálogo curto, contato comercial (`contact`), atendimento em WhatsApp (`community`) e apresentação (`text`) em um único link na bio.

---

## 2. Fases de Lançamento Orgânico (Custo Zero → Reinvestimento)

| Fase | Orçamento | Objetivo principal | Ações práticas |
| :--- | :--- | :--- | :--- |
| **Fase 0 — Prontidão & Prova Própria** | R$ 0 | Garantir estabilidade e vitrine real do produto antes de convidar terceiros | Manter o perfil oficial do responsável publicado e atualizado semanalmente como vitrine viva; validar `GET /api/health`, crons (`/api/cron/prune-analytics` e `/api/cron/keep-alive`) e fluxos de login/upload; conferir `docs/legal/inventario-lgpd-cookies.md` antes de abrir cadastro público. |
| **Fase 1 — Validação 1-on-1 & Onboarding Assistido (Concierge)** | R$ 0 | Validar dor real e ativar os primeiros usuários reais sem depender de tráfego pago | Executar o experimento de `docs/product/avaliacao-inicial-de-negocio.md` (entrevistar 8 criadores/afiliados que publicam links semanalmente); abordar manualmente pequenos negócios e criadores via DM/WhatsApp/Discord; montar a primeira página junto em 15 minutos usando os presets (`affiliate`, `creator`, `business`) e acompanhar por 14 dias. |
| **Fase 2 — Distribuição Orgânica Recorrente** | R$ 0 a mínimo | Transformar uso real dos primeiros perfis em aquisição orgânica contínua | Publicar demonstrações curtas (Reels/TikTok/Shorts/X/LinkedIn) mostrando problemas concretos resolvidos pelo produto (ex.: painel "Achado da semana" com expiração automática no domingo e contagem de cópias do cupom); estruturar vitrines temáticas reais para nichos; aproveitar o rodapé discreto das páginas públicas como descoberta orgânica; consolidar aprendizados de uso com os primeiros criadores. |
| **Fase 3 — Reinvestimento Disciplinado** | Somente após retorno/evidência | Escalar canais apenas quando a ativação e retenção orgânicas estiverem provadas | Só alocar verba para testes pagos, infraestrutura dedicada adicional ou ferramentas de aquisição após atingir os critérios objetivos da Seção 4, reinvestindo fração limitada dos primeiros retornos financeiros ou receita validada. |

---

## 3. Funil Mensurável com Métricas Reais do App

Para evitar métricas inventadas ou ferramentas externas invasivas antes da hora, o funil de lançamento utiliza **exclusivamente os sinais já coletados pelo LinkHub** mais registros simples de contato manual da Fase 1:

| Etapa do Funil | Pergunta operacional | Fonte de medição real | Observações e limites técnicos |
| :--- | :--- | :--- | :--- |
| **1. Abordagem & Entrevista (Fase 1)** | Quantas pessoas qualificadas aceitaram testar ou responderam sobre a dor atual? | Planilha/registro interno do onboarding assistido (manual) | Necessário enquanto `NEXT_PUBLIC_SIGNUPS_OPEN=false` e sem CRM no app. |
| **2. Ativação do Criador** | O criador publicou um perfil real com blocos ativos e colocou o link na bio/canal? | Presença de `profiles`, `sections` (`active = true`) e primeiras entradas em `profile_views` | Indica publicação efetiva, não apenas conta criada. |
| **3. Tráfego na Página Pública** | De onde vêm as visitas do perfil publicado e em qual dispositivo? | Tabela `profile_views` (`POST /api/view`) no `/dashboard/analytics`: `totalViews`, `last7dViews`, `topReferrers` (`referrer_host`), `deviceBreakdown` | **Limite:** registra hits de carregamento da página (rate limit de 30 req/min/IP em memória); não identifica visitantes únicos nem sessão contínua. |
| **4. Conversão / Engajamento em Blocos** | Visitantes estão clicando nos produtos/links/comunidades e copiando cupons ou e-mail? | Tabela `section_clicks` (`POST /api/click`) no `/dashboard/analytics`: `totalClicks`, `totalCopies`, `ctr`, `topSections` | `ctr = (totalClicks + totalCopies) / totalViews * 100`. **Limite:** não mede conversão final em checkout ou venda em lojas terceiras (ex.: Amazon/Shopee). |
| **5. Retenção do Criador (14+ dias)** | O criador mantém o link ativo na bio e continua atualizando blocos ou recebendo visitas/cliques? | Série diária em `dailySeries` (`7d` / `30d`) + atualizações reais em `sections` | Mede permanência real sem depender de pesquisas subjetivas. |

> **Nota de privacidade:** não adicionar pixels de terceiros ou cookies não essenciais para "compensar" limites do analytics sem atualizar primeiro os avisos legais e implementar consentimento adequado conforme `docs/legal/inventario-lgpd-cookies.md`.

---

## 4. Critérios Objetivos de Decisão (Gates)

Estes critérios funcionam como travas objetivas para evitar desperdício de tempo e dinheiro antes de cada salto de investimento. **Nenhum deles é garantia de resultado** — são condições mínimas propostas para avançar de fase.

### Gate A — Antes de abrir cadastro público (`NEXT_PUBLIC_SIGNUPS_OPEN=true`)
1. **Infraestrutura de acesso operacional:** Custom SMTP (Resend) e/ou Google OAuth testados em produção conforme `docs/auth-setup.md`.
2. **Pendências legais mínimas fechadas:** dados formais do controlador definidos e fluxos conferidos contra `docs/legal/inventario-lgpd-cookies.md` (incluindo avaliação de Marco Civil, bases legais e ECA Digital).
3. **Onboarding validado manualmente:** fluxo de `/register` + escolha de preset + publicação no `@username` testado com primeiros usuários sem bloqueios críticos de usabilidade.

### Gate B — Antes de gastar qualquer valor em tráfego pago
1. **Dor recorrente confirmada (referência: [Avaliação inicial de negócio](../product/avaliacao-inicial-de-negocio.md)):** mínimo de **5 de 8** criadores/usuários entrevistados relatando a mesma dor recorrente atendida pelos blocos do LinkHub.
2. **Ativação e uso sustentado sem empurrão diário:** mínimo de **3 usuários ativos** mantendo a página do LinkHub na bio por pelo menos **14 dias consecutivos**, gerando visitas (`profile_views`) e interações (`section_clicks`) reais recorrentes.
3. **Economia e funil self-service prontos:** Gate A concluído (`NEXT_PUBLIC_SIGNUPS_OPEN=true`), taxa de ativação orgânica compreendida e proposta de valor clara o suficiente para converter tráfego frio sem call 1-on-1.
4. **Orçamento protegido:** verba de teste proveniente apenas de caixa reservado ou primeiros retornos, nunca comprometendo custo fixo essencial de operação.

### Gate C — Antes de ativar cobrança / planos pagos (billing)
1. **Sinal explícito de disposição a pagar em BRL:** teste de oferta concreta em BRL (conforme metodologia do agente `linkhub_pricing` e experimento descrito em `docs/product/avaliacao-inicial-de-negocio.md`), com comprovação de intenção real (pré-venda, assinatura piloto ou compromisso verificável), e não apenas "elogios" em entrevista.
2. **Decisão explícita do responsável em `context.md`:** atualização formal da matriz de decisões (`Monetização da Plataforma`) definindo modelo, preços em BRL e o que permanece gratuito para visitantes e criadores.
3. **Prontidão técnica e operacional:** implementação de gateway/checkout, controle de entitlements, política de cancelamento/reembolso e revisão fiscal/contábil antes de publicar preços ou liberar paywall.

---

## 5. Separação: Fatos Verificados vs. Hipóteses de Crescimento

- **Fatos verificados no repositório:**
  - Existem 9 tipos de blocos (`link`, `product`, `coupon`, `community`, `video`, `text`, `contact`, `panel`, `header`), 3 presets, 5 temas, agendamento com RLS, `profile_views` + `section_clicks` com retenção de 12 meses configurada em código, exportação JSON e exclusão de conta com limpeza dos buckets `avatars` e `block-media`.
  - `NEXT_PUBLIC_SIGNUPS_OPEN` e `NEXT_PUBLIC_CUSTOM_DOMAINS_ENABLED` têm padrão `false`.
  - Não existe billing, cobrança, checkout, CRM ou workspace multi-membro implementado.
- **Hipóteses de crescimento a testar na prática:**
  - Criadores/afiliados e pequenos negócios brasileiros vão preferir a combinação `product` + `coupon` + `community` + `contact` com agendamento em relação às alternativas gratuitas existentes.
  - O onboarding assistido na Fase 1 revelará quais blocos geram maior CTR e quais objeções impedem retenção após 14 dias.
  - Distribuição orgânica demonstrando casos de uso reais conseguirá gerar os primeiros usuários ativos sem gasto com mídia paga.
