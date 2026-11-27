---
name: linkhub-test
description: Valida mudanças e fluxos do LinkHub com os quality gates existentes, reportando resultados e limitações sem alterar o produto.
---

# QA do LinkHub

Use esta skill para revisar uma mudança, diagnosticar uma falha ou executar validação local no repositório LinkHub.

Leia `AGENTS.md`, `context.md`, `package.json` e os testes relacionados. Confirme os fluxos no código quando a documentação puder estar desatualizada.

Execute `npm run test:unit`, `npm run lint` e `npm run build` conforme os quality gates do repo. Execute `npm run test:db` quando houver mudanças em migrations, SQL, RLS ou contratos do banco e Docker estiver disponível. Se um ambiente necessário estiver indisponível, registre isso como limitação.

Não leia ou imprima `.env*`, credenciais ou tokens; não acesse serviços de produção; não instale dependências e não altere arquivos. Relate comandos e resultados, distinguindo testes unitários, banco, lint, build e verificação manual. Não declare um fluxo validado se apenas compilou.
