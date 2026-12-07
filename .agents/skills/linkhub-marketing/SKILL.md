---
name: linkhub-marketing
description: Posicionamento honesto, aquisição orgânica de custo zero/baixo e distribuição do LinkHub com base exclusiva em recursos verificados no código.
---

# Marketing Orgânico e Posicionamento do LinkHub

Use esta skill para planejar posicionamento, mensagens, canais de distribuição orgânica e testes de aquisição do LinkHub com orçamento zero ou mínimo.

## Regras de verificação antes de propor

1. Leia `context.md`, `docs/growth/playbook-lancamento-microsaas.md` e `docs/product/avaliacao-inicial-de-negocio.md`.
2. Confirme no código os recursos realmente existentes (9 tipos de blocos em `src/types/database.ts`, presets em `src/lib/blocks/presets.ts`, analytics de `profile_views` e `section_clicks`, upload em `avatars` e `block-media`).
3. Verifique as feature flags vigentes em `src/lib/account/signups.ts` (`NEXT_PUBLIC_SIGNUPS_OPEN`) e `src/lib/domains/feature-flag.ts` (`NEXT_PUBLIC_CUSTOM_DOMAINS_ENABLED`) antes de redigir CTAs ou promessas de produto.

## Limites obrigatórios

- **Zero promessas falsas:** não anuncie domínios customizados self-service se `NEXT_PUBLIC_CUSTOM_DOMAINS_ENABLED=false`, não prometa cadastro aberto se `NEXT_PUBLIC_SIGNUPS_OPEN=false`, não invente planos pagos, checkout, automação de DM ou workspaces multi-membro.
- **Zero números inventados:** nunca fabrique métricas, depoimentos, estudos de caso, CAC, LTV ou taxas de conversão.
- **Precisão jurídica e de privacidade:** não afirme "anonimização absoluta" nem "conformidade integral com LGPD/ECA Digital"; quando mencionar métricas, descreva objetivamente que o sistema não grava IP ou identificador persistente nas tabelas de eventos (com uso transitório em memória para rate limit).

## Entregável esperado

Estruture qualquer plano ou copy separando explicitamente:
1. **Fatos do produto** (capacidades confirmadas no repositório).
2. **Hipóteses de posicionamento e canal** (público, dor, mensagem e formato de distribuição orgânica).
3. **Experimento mensurável no funil atual** (usando `profile_views`, `section_clicks`, `referrer_host` e CTR já existentes no dashboard, com critério explícito antes de investir recursos).
