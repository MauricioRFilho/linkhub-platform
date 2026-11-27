# LinkHub — Contexto, Princípios e Decisões de Produto

**Status:** Documento vivo de produto  
**Última Atualização:** 7 de outubro de 2026  
**Responsável Técnico:** Jarvis (Assistente de Engenharia Sênior) & Mauricio Filho  

Este documento registra a intenção de produto e as decisões acordadas para o LinkHub. Consulte-o antes de definir novas funcionalidades ou alterar o rumo da plataforma. Diferencie sempre o que foi **decidido**, o que é uma **premissa de trabalho** e o que permanece **em aberto**.

---

## 🎯 1. Visão do Produto

O **LinkHub** é uma plataforma que vai além de uma árvore estática de links. Ela funciona como o ponto focal digital de criadores independentes, afiliados, profissionais e empresas, permitindo construir **páginas de alta conversão, portfólios e apresentações profissionais de forma 100% dinâmica e autônoma**, sem necessidade de código ou deploys adicionais.

O criador deve ter liberdade para recomendar produtos com cupons promocionais em períodos específicos (ex: "oferta válida só esta semana"), engajar visitantes em suas comunidades (WhatsApp, Discord, Telegram), exibir vídeos e divulgar seus serviços com métricas claras de desempenho.

---

## 👥 2. Públicos-Alvo

- **Criadores de Conteúdo & Afiliados:** Recomendar produtos, cupons exclusivos com cópia em 1 clique, vídeos recentes e atrair membros para comunidades exclusivas.
- **Profissionais Independentes:** Reunir portfólio, projetos em destaque, agendamento de reuniões e canais de contato direto.
- **Pequenas e Médias Empresas:** Apresentar a marca, serviços, canais de atendimento e produtos em um link unificado e elegante para a bio das redes sociais.
- **Empresas de Maior Porte:** Portal institucional de entrada com múltiplos canais e departamentos (recursos multi-equipe planejados para etapas futuras).

---

## ⚖️ 3. Princípios Inegociáveis

1. **Acesso Público Gratuito:** Qualquer visitante pode acessar e interagir com as páginas públicas sem fricção ou login.
2. **Personalização Sem Código:** Todo o conteúdo (blocos, painéis, layouts, cores de destaque, fotos e dados) é gerenciado pelo próprio usuário no painel administrativo.
3. **Privacidade e Minimização:** Analytics registra interação por bloco, horário, host de referência e classe ampla de dispositivo, sem identificador direto do visitante nem IP na tabela de eventos. O IP é processado transitoriamente pelo limite de requisições; logs e retenções de provedores precisam ser documentados antes de qualquer alegação de anonimização ou conformidade.
4. **Segurança por Padrão (Zero Trust):** Políticas rigorosas de Row-Level Security (RLS) garantem que dados ocultos ou agendados para o futuro jamais vazem pela API pública.
5. **Performance e Resiliência:** Zero carregamento bloqueante de recursos externos (ex: iframes de vídeo utilizam facades leves e só carregam sob demanda).

---

## 📊 4. Matriz de Decisões e Premissas

| Tema | Estado | Decisão |
| :--- | :--- | :--- |
| **Proposta de Valor** | Decidido | Página dinâmica de links, afiliados, portfólio e apresentação com múltiplos formatos de bloco. |
| **Arquitetura de Blocos** | Decidido | Modelo unificado baseado na tabela `sections` com `parent_id` (painéis) e `config` tipado via JSONB. |
| **Lançamento Inicial** | Decidido | Publicar primeiro o perfil do proprietário e manter novos cadastros fechados. |
| **Layouts de Painel** | Decidido | Suporte nativo aos formatos: Spotlight (destaque com brilho), Grid (grade 2 colunas), Carousel (deslizável com scroll-snap) e List (vertical). |
| **Agendamento** | Decidido | Publicação (`starts_at`) e expiração (`ends_at`) automáticas, com atalho de 1 clique "Válido até o fim desta semana". |
| **Modelos Prontos (Presets)** | Decidido | Presets de 1 clique para Afiliados (Achado da semana), Criadores de Conteúdo e Empresas. |
| **Analytics** | Decidido | Rastreamento assíncrono de cliques/cópias via `navigator.sendBeacon` e RPC restrita `track_click`; não há IP ou identificador persistente de visitante na tabela. Retenção-alvo de 12 meses. |
| **Formatação de Texto** | Decidido | Markdown seguro e sanitizado, sem injeção direta de HTML cru. |
| **Monetização da Plataforma** | Em aberto | Planos Pro/Enterprise, taxas sobre vendas ou temas premium permanecem para definição posterior. |
| **Domínios Próprios** | Decidido | Mapeamento de domínio próprio por perfil via DNS TXT + Host proxy no Next.js com SSL automático via Vercel. |
| **Workspaces Multi-Membro** | Em aberto | Colaboração em equipe e permissões corporativas ficam para versão futura. |

---

## 📜 5. Histórico e Registro de Decisões

- **2026-11-24 — Revisão de Segurança e Privacidade:**
  - Corrigido o limite de dados enviados pelo browser no referrer do analytics, reduzindo-o ao domínio de origem.
  - A RPC de analytics deixa de aceitar chamadas da chave pública; gravações passam pelo endpoint servidor e pelo limite local best-effort.
  - Vídeos de terceiros deixam de solicitar miniaturas automaticamente e passam a mostrar aviso e opção explícita para carregar o provedor.
  - Cookies de sessão Supabase recebem `Secure` em produção e `SameSite=Lax`; cookies de autenticação permanecem acessíveis ao cliente browser para manter o fluxo SSR.
  - Páginas iniciais de privacidade, termos e cookies criadas em `/legal/*`, sem divulgação de dados pessoais do responsável. A natureza jurídica formal do controlador e algumas bases legais ainda precisam de confirmação.
  - Retenção-alvo de analytics definida em 12 meses com rotina diária por Vercel Cron. A ativação em produção depende de `CRON_SECRET` e deploy; conta após exclusão e logs de provedores permanecem desconhecidos.
  - Cadastro de criadores passou a exigir autodeclaração 18+ sem coleta de nascimento/documento; declaração mínima é gravada no servidor e a política de inserção do perfil no banco a exige. Isso não verifica a idade real, e as páginas públicas continuam acessíveis sem login.
  - O painel oferece exportação JSON e exclusão irreversível. O fluxo remove o domínio da Vercel quando configurado, arquivos de avatar e usuário Supabase; as FKs removem perfil, conteúdo, métricas e declaração. Backups e logs dos provedores continuam sem prazo confirmado.
  - Vercel Functions configuradas para São Paulo (`gru1`) nas próximas implantações. A região atual do projeto Supabase continua desconhecida; migrá-lo para São Paulo exigiria novo projeto e migração de dados.
  - A incidência do ECA Digital permanece em avaliação: páginas públicas são acessíveis sem login e o código não verifica idade nem oferece mediação parental; não declarar conformidade integral sem avaliar serviço e públicos.

- **2026-10-02 — Fundação da Plataforma:**
  - Definição do escopo inicial: Next.js App Router, Supabase Auth (Magic Link), temas clássicos e perfil único por usuário.
- **2026-10-07 — Plataforma 100% Dinâmica, Presets e Analytics:**
  - Evolução da estrutura de `sections` para comportar múltiplos tipos de blocos (`link`, `product`, `coupon`, `community`, `video`, `text`, `header`, `panel`).
  - Suporte a agrupadores (Painéis) com layouts variados e contagem regressiva para promoções.
  - Implementação de presets prontos por nicho para onboarding instantâneo.
  - Correção de segurança na política RLS para impedir vazamento de blocos agendados antes da data de lançamento.
  - Adição de infraestrutura de analytics anônimo com painel visual de conversão.
- **2026-10-07 — Go-Live em Produção (`links.cadencecode.com.br`):**
  - Configuração do subdomínio `links.cadencecode.com.br` no DNS da Cloudflare (`cname.vercel-dns.com` em DNS Only) via `scripts/cloudflare.mjs`.
  - Provisionamento automático de projeto e associação de domínio na Vercel via REST API (`scripts/vercel.mjs`).
  - Deploy em produção concluído com status `READY` e SSL ativo.
  - Ponto pendente de Auth documentado em [docs/auth-setup.md](file:///c:/Users/Mauricio.filho/Documents/GitHub/linkhub-platform/docs/auth-setup.md): habilitar provider Google no Supabase ou utilizar Magic Link por e-mail com as Redirect URLs configuradas.
- **2026-10-14 — Domínios Próprios e Handles Sociais (@):**
  - Implementação do suporte a domínios próprios por usuário (`custom_domains`) com proteção contra sequestro via validação de TXT `_linkhub`.
  - Roteamento por Host no middleware `proxy.ts` com cache de 60s em memória e rewrite dinâmico para a página pública.
  - Isolamento de escopo (apenas home é servida em domínios próprios; dashboard redireciona permanentemente para o domínio oficial).
  - Suporte a @handle para Instagram e TikTok no painel de perfil, com preenchimento em 1 clique a partir do username da plataforma.
  - Adaptação do validador de username para permitir pontos (`.`), espelhando handles sociais sem conflitar com arquivos estáticos.

---

## 🔮 6. Próximos Passos (Backlog Estratégico)

1. **Configuração de Auth Supabase:** Concluir ativação do Google OAuth ou testar fluxo com Magic Link em produção.
2. **Reordenação Drag-and-Drop:** Adicionar biblioteca visual para arrastar blocos entre painéis no dashboard.
3. **Upload Direto de Mídia:** Permitir upload de imagens de capa e miniaturas diretamente para o bucket do Supabase Storage.
4. **Relatórios Semanais Automatizados:** Notificação por e-mail com resumo semanal de cliques e cupons mais copiados.

