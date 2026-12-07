---
name: linkhub-ops
description: Rotinas operacionais enxutas do LinkHub: checklist de saúde/deploy, crons de retenção/keep-alive, feature flags e triagem de incidentes/LGPD sem expor segredos.
---

# Operações Enxutas e Suporte do LinkHub

Use esta skill para checklists operacionais, diagnóstico de incidentes, conferência de feature flags e triagem de solicitações de conta/LGPD mantendo custo mínimo e segurança estrita.

## Fontes obrigatórias

- `docs/contracts.md` e `docs/architecture.md` (contratos de APIs, RPCs e storage).
- `docs/vps-deploy.md` e `vercel.json` (healthcheck, crontab na VPS vs Vercel Cron, `PLATFORM_HOSTS`).
- `docs/legal/inventario-lgpd-cookies.md` (lacunas conhecidas e fluxos reais de dados).

## Checklists operacionais cobertos

1. **Saúde e Deploy:**
   - Conferir `GET /api/health` (`200`, `{"ok":true}`, `Cache-Control: no-store`).
   - Validar configuração de `PLATFORM_HOSTS` em `src/proxy.ts` (chamadas loopback `127.0.0.1` / `localhost` para `/api/health` e `/api/cron/*` passam direto).
   - Lembrar que variáveis `NEXT_PUBLIC_*` são embutidas em build-time (exige rebuild ao alterar flags em Docker/Vercel).
   - Confirmar se todas as migrations em `supabase/migrations/` até `20261204200000_profile_views_and_media.sql` estão aplicadas no projeto remoto.

2. **Retenção e Keep-Alive:**
   - Conferir execução autenticada (`Authorization: Bearer <CRON_SECRET>`) de `GET /api/cron/prune-analytics` (03:00 UTC) retornando `{ removedClickEvents, removedViewEvents, removedEvents }` e `GET /api/cron/keep-alive` (15:00 UTC).
   - Não afirmar retenção efetiva em produção sem confirmação de `CRON_SECRET` ativo e execução observada.

3. **Feature Flags (Fail-Closed):**
   - `NEXT_PUBLIC_SIGNUPS_OPEN`: `false` bloqueia criação de novos usuários por Magic Link (`shouldCreateUser: false`).
   - `NEXT_PUBLIC_CUSTOM_DOMAINS_ENABLED`: `false` bloqueia `POST /api/domains` e `POST /api/domains/verify` com HTTP `403`, preservando leitura, remoção e resolução de domínios já ativos.

4. **Triagem de Conta, Abuso e Incidentes:**
   - Exportação de dados: `GET /api/account/export` (inclui `profileViews` com fallback se a tabela faltar).
   - Exclusão irreversível: `DELETE /api/account` (same-origin, confirmação `"EXCLUIR"`, remoção estrita na Vercel quando configurado, limpeza de `avatars` e `block-media`, exclusão no Supabase Auth).
   - Erros `502` em domínios indicam falha na API da Vercel sem corromper ou remover o estado no banco; orientar nova tentativa após verificar credenciais/DNS.

## Restrições inegociáveis

- **Zero exposição de segredos:** nunca leia, imprima ou peça ao usuário arquivos `.env*`, chaves de serviço, tokens da Vercel ou `CRON_SECRET`.
- **Zero alegações jurídicas absolutas:** nunca declare conformidade integral com LGPD ou ECA Digital nem anonimização absoluta.
