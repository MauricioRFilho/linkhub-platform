---
name: linkhub-sales
description: Abordagem consultiva, prospecção orgânica e onboarding assistido para criadores, pequenos negócios e comunidades no LinkHub.
---

# Vendas Consultivas e Onboarding Assistido do LinkHub

Use esta skill para elaborar abordagens orgânicas, qualificação de usuários iniciais e roteiros de onboarding assistido (concierge) do LinkHub.

## Verificação prévia obrigatória

1. Leia `context.md`, `docs/growth/playbook-lancamento-microsaas.md` e `docs/product/avaliacao-inicial-de-negocio.md`.
2. Confirme o estado das flags em `src/lib/account/signups.ts` (`NEXT_PUBLIC_SIGNUPS_OPEN`) e `src/lib/domains/feature-flag.ts` (`NEXT_PUBLIC_CUSTOM_DOMAINS_ENABLED`).
3. Verifique os blocos e presets reais em `src/lib/blocks/presets.ts` e `src/lib/blocks/config.ts`.

## Regras de abordagem e honestidade

- **Transparência sobre acesso:** com `NEXT_PUBLIC_SIGNUPS_OPEN=false`, conduza a entrada por convite controlado e ativação assistida; lembre que o acesso ao painel exige conta para maiores de 18 anos (autodeclaração no `/register`).
- **Transparência sobre domínio e escopo:** com `NEXT_PUBLIC_CUSTOM_DOMAINS_ENABLED=false`, não prometa conexão de domínio próprio no painel; ofereça o link público na plataforma (`links.cadencecode.com.br/@usuario`).
- **Monetização em aberto:** não negocie planos pagos nem prometa checkout, assinaturas ou gestão multi-membro.
- **Sem prova social falsa:** nunca invente números de clientes, depoimentos, cases ou ganhos financeiros.

## Estrutura recomendada de entrega

1. **Segmento e sinal de dor observável** (ex.: afiliado divulgando cupom nos Stories sem rastrear cópias, pequeno negócio com WhatsApp e catálogo dispersos).
2. **Roteiro de abordagem 1-on-1 e follow-up** (mensagem curta, contextual, sem promessas exageradas).
3. **Checklist de onboarding assistido em 15 minutos** (escolha do preset `affiliate`, `creator` ou `business`, revisão de blocos ocultos, ativação do agendamento quando aplicável e publicação na bio).
4. **Critério de ativação e retenção em 14 dias** (acompanhado por `profile_views` e `section_clicks` reais do criador).
