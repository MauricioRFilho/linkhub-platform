# Inventário técnico de dados, cookies e pendências legais

**Atualizado em:** 08/12/2026  
**Status:** diagnóstico do código e rascunho interno; não publicar como política de privacidade nem como parecer jurídico.

Este inventário registra o que o repositório comprova e separa isso dos controles operacionais que ainda precisam ser confirmados com o responsável pelo LinkHub e com os provedores.

## Fluxos encontrados no código

| Fluxo | Dados observados | Destino/finalidade técnica | Retenção confirmada no repositório |
| --- | --- | --- | --- |
| Login e sessão | E-mail e identificador da conta Supabase; tokens de sessão no cookie | Supabase Auth, Google OAuth quando usado, sessão SSR do dashboard | Durante a conta ativa; a exclusão pelo painel remove o usuário Auth e os dados relacionados via cascata. Backups e logs de provedores: não sei |
| Elegibilidade 18+ | Identificador da conta, versão do texto e horário da autodeclaração; sem data de nascimento ou documento | Tabela privada `adult_declarations`, acessível pelo servidor | A linha é removida quando a conta é excluída; retenção de backups do provedor: não sei |
| Perfil público | Nome de exibição, username, bio, avatar, links sociais, conteúdo e imagens/capas de blocos, tema e metadados SEO | Supabase Database/Storage (buckets `avatars` e `block-media`); renderização pública conforme configuração do criador | Conteúdo persiste até ser alterado/removido; exclusão da conta remove os arquivos de ambos os buckets. Retenção de backups do provedor não confirmada |
| Domínio próprio | Hostname, token TXT de verificação, estado e horário de verificação | Supabase; Vercel para vincular e servir o domínio | O painel tenta remover o domínio e o alias `www` da Vercel antes da exclusão e remove a linha do Supabase; registros externos de DNS configurados pela pessoa não são controlados pelo LinkHub |
| Analytics de interação | ID do bloco, ID do perfil derivado no banco, tipo `click`/`copy`, host de referência, classe ampla de dispositivo e horário | Endpoint `/api/click`, RPC `track_click`, tabela `section_clicks`; métricas agregadas no dashboard do perfil | Meta de 12 meses; expurgo diário (`prune_expired_section_clicks()`) configurado em código. Ativação em produção depende de `CRON_SECRET` e deploy; prazo efetivo atual: não sei |
| Analytics de visualização | ID do perfil, host de referência truncado (`referrer_host`), classe ampla de dispositivo (`mobile`/`desktop`/`tablet`) e horário; sem IP ou identificador persistente de visitante na tabela | Endpoint `/api/view`, RPC `track_profile_view`, tabela `public.profile_views`; métricas de visitas/CTR no dashboard do perfil | Meta de 12 meses; expurgo diário (`prune_expired_profile_views()`) configurado em código junto ao `/api/cron/prune-analytics`. Ativação em produção depende de migration aplicada, `CRON_SECRET` e deploy; prazo efetivo atual: não sei |
| Limite de analytics | Primeiro valor de `x-forwarded-for`, apenas como chave transitória em mapa de memória | Proteção best-effort dos endpoints `/api/click` (60 req/min/instância) e `/api/view` (30 req/min/instância); não é gravado nas tabelas de eventos | Entradas expiradas são limpas durante requisições; a confiança no header depende do proxy e não substitui limitação distribuída |
| Acesso e operação | IP, horário, user-agent e outros metadados podem ser processados por hospedagem, CDN, autenticação e banco | Vercel, Supabase e provedores de autenticação | Retenção de logs dos provedores: não sei |
| Vídeos externos | Dados técnicos da conexão do visitante ao abrir o iframe | YouTube ou TikTok, somente após a pessoa escolher carregar o vídeo | Definido pelos provedores; não controlado pelo LinkHub |

O código não contém identificador persistente de visitante no analytics e as tabelas de eventos (`section_clicks` e `profile_views`) não gravam IP ou cookie ID. Isso, isoladamente, não permite declarar que todo o tratamento é anônimo ou que não há retenção de IP em camadas de hospedagem.

## Regiões e retenção

- **Supabase:** região ativa do projeto: **não sei**. O destino desejado é São Paulo (`sa-east-1`). A região de um projeto existente não pode ser alterada; para mudar, é necessário criar outro projeto e migrar dados/configuração.
- **Vercel Functions:** `vercel.json` direciona as Functions para São Paulo (`gru1`) nas próximas implantações. Região da implantação atualmente ativa: **não sei**. A CDN é global e essa configuração não implica residência integral no Brasil.
- **Conta e conteúdo:** mantidos enquanto a conta estiver ativa. O painel oferece exportação JSON e exclusão irreversível; a exclusão remove o usuário Auth, o perfil e as tabelas dependentes por cascata, arquivos dos buckets `avatars` e `block-media` e associação de domínio. Backups e logs dos provedores: **não sei**.
- **Analytics:** as funções `prune_expired_section_clicks()` e `prune_expired_profile_views()` removem eventos com mais de um ano. A rotina diária (`/api/cron/prune-analytics`) só executará após configurar `CRON_SECRET`, aplicar as migrations e implantar a versão; resultado em produção ainda não confirmado.
- **Logs e backups de fornecedores:** prazos: **não sei**. Confirmar diretamente nos painéis, contratos e documentações de Supabase, Vercel, Google e provedores de vídeo.

## Cookies e armazenamento no navegador

- O uso de cookies próprios encontrado é o da sessão Supabase Auth, necessário para login e continuidade da sessão SSR. `path=/`, `SameSite=Lax` e `Secure` em produção ficam definidos em `src/lib/supabase/cookies.ts`.
- Nome e duração dos cookies atualmente configurados no projeto Supabase Auth: **não sei**; conferir no painel de autenticação.
- `HttpOnly` não é configurado porque o cliente Supabase no navegador precisa ler/renovar a sessão. Isso aumenta a importância de manter prevenção de XSS e dependências atualizadas.
- Não foi encontrado cookie de analytics, publicidade ou fingerprinting criado pelo LinkHub.
- As miniaturas do YouTube não são mais buscadas na abertura da página. O iframe de YouTube/TikTok só é criado depois de aviso sobre o provedor e ação explícita para carregar. A preferência não é persistida em cookie.
- A sessão pode ser enviada em chamadas same-origin do navegador; isso não significa que o analytics crie ou leia um identificador de visitante.
- A plataforma exibe um aviso informativo de cookies essenciais (`CookieNoticeBanner`) e armazena apenas a confirmação de leitura em `localStorage` (`linkhub_cookie_notice_v1 = "ack"`), sem criar cookies não essenciais de analytics ou publicidade. Se forem adicionados analytics, publicidade, pixels ou armazenamento opcional no futuro, configurar opt-in prévio, rejeição tão fácil quanto aceitação, escolha por finalidade/categoria e revogação acessível, seguindo a orientação da ANPD.

## Controles implementados nesta revisão

- As RPCs `track_click` e `track_profile_view` deixam de ser executáveis pelos papéis `anon` e `authenticated`; só o `service_role` do servidor pode chamá-las. As rotas públicas (`/api/click` e `/api/view`) validam os dados antes da chamada.
- O corpo das rotas `/api/click` e `/api/view` é limitado a 1 KiB, e `kind` inválido em `/api/click` ou UUID inválido é rejeitado.
- O navegador envia apenas a origem do `document.referrer`; caminhos, query strings e fragmentos não são enviados ao endpoint.
- Ambas as rotas usam limite por IP em memória, por instância (60 req/min em `/api/click` e 30 req/min em `/api/view`). Isso reduz abuso simples, mas não é um limitador distribuído e deve ser substituído/configurado na borda antes de depender dele como defesa contra volume coordenado.
- A rotina diária de analytics (`/api/cron/prune-analytics`) usa um segredo de cron e executa `prune_expired_section_clicks()` e `prune_expired_profile_views()`, apagando somente eventos com mais de 12 meses. A ativação depende de segredo, migration e deploy, sem alteração de conteúdo de conta/perfil.
- Respostas recebem `X-Content-Type-Options`, `Referrer-Policy` e `Permissions-Policy`. CSP ainda precisa de uma política testada com os domínios de vídeos, imagens e fontes realmente usados.
- O cadastro requer autodeclaração 18+ registrada pelo servidor; a política de inserção de perfil no banco rejeita contas sem essa declaração. Isso não verifica a idade real. A declaração guarda somente o identificador da conta, versão do texto e horário.
- A exclusão autenticada exige confirmação textual, tenta remover o domínio da Vercel quando configurado, apaga os arquivos nos buckets `avatars` e `block-media` e então exclui o usuário Auth; as FKs eliminam perfil, blocos, métricas (`section_clicks` e `profile_views`) e a declaração. Falhas em provedores externos interrompem o fluxo antes da exclusão da conta; ações distribuídas podem exigir nova tentativa.
- A exportação JSON autenticada (`GET /api/account/export`) inclui a conta, dados de perfil e blocos, domínio, declaração 18+, eventos de cliques/cópias (`analyticsEvents`) e eventos de visualização de perfil (`profileViews`, com fallback seguro caso `profile_views` ainda não exista no banco). A resposta não é armazenada em cache (`Cache-Control: private, no-store`).

## Pendências para fechar antes de publicar aviso legal

1. O canal informado é contato@cadencecode.com.br. A natureza jurídica e a identificação formal do controlador não foram informadas para publicação; a página usa a marca Cadence Code e não expõe dados pessoais do responsável.
2. Revisar base legal por fluxo com assessoria e definir a relação do LinkHub com criadores que publicam dados de terceiros.
3. Avaliar com assessoria jurídica a aplicação do Marco Civil da Internet ao operador concreto. O art. 15 prevê guarda de registros de acesso a aplicações por seis meses para provedor constituído como pessoa jurídica que atue de forma organizada, profissional e com fins econômicos. Essa aplicação depende dos fatos do negócio; não criar coleta persistente de IP sem essa análise.
4. Confirmar a região do Supabase e as regiões/logs/backups dos provedores; configurar e verificar o segredo do Vercel Cron antes de tratar a retenção de analytics de 12 meses como ativa.
5. Revisar bases legais por fluxo com assessoria. A página publica a marca e o canal informado, sem expor dados pessoais ou sensíveis do responsável.
6. Confirmar a identificação formal do controlador e revisar as páginas `/legal/privacidade`, `/legal/termos` e `/legal/cookies` com assessoria antes de tratá-las como versão jurídica final.
7. Avaliar a incidência do ECA Digital (Lei nº 15.211/2025), em vigor desde 17/03/2026. O cadastro de criadores exige autodeclaração 18+, sem verificação independente; as páginas públicas seguem acessíveis sem login. Aplicabilidade e obrigações devem ser avaliadas para o serviço e seus públicos antes de declarar conformidade integral.

## Fontes oficiais consultadas

- [Lei nº 13.709/2018 (LGPD), texto compilado](https://www.planalto.gov.br/ccivil_03/_ato2015-2018/2018/lei/l13709.htm)
- [ANPD — Guia orientativo Cookies e proteção de dados pessoais](https://www.gov.br/anpd/pt-br/centrais-de-conteudo/materiais-educativos-e-publicacoes/guia_orientativo_cookies_e_protecao_de_dados_pessoais)
- [ANPD — recomendações sobre banner e política de cookies](https://www.gov.br/anpd/pt-br/assuntos/noticias/anpd-emite-recomendacoes-para-adequacao-da-pratica-de-coleta-de-cookies-do-portal-gov.br)
- [Lei nº 12.965/2014 (Marco Civil da Internet), texto compilado](https://www.planalto.gov.br/ccivil_03/_ato2011-2014/2014/lei/l12965.htm)
- [Decreto nº 8.771/2016, texto compilado](https://www.planalto.gov.br/ccivil_03/_ato2015-2018/2016/decreto/d8771.htm)
- [Lei nº 15.211/2025 (Estatuto Digital da Criança e do Adolescente)](https://www.planalto.gov.br/ccivil_03/_ato2023-2026/2025/lei/l15211.htm)
- [ANPD — orientação sobre escopo e acesso provável no ECA Digital, publicada em 28/10/2026](https://www.gov.br/anpd/pt-br/assuntos/noticias/anpd-publica-guia-que-esclarece-quem-deve-cumprir-e-quais-sao-as-responsabilidades-das-plataformas-na-protecao-de-criancas-e-adolescentes)
- [ANPD — transferência internacional de dados](https://www.gov.br/anpd/pt-br/assuntos/assuntos-internacionais/transferencia-internacional-de-dados)

Orientação técnica não substitui avaliação jurídica sobre o modelo concreto de operação, contratos e destinatários do serviço.
