# ☁️ Guia de Automação Cloudflare (LinkHub Platform)

Este guia explica como usar o script [`scripts/cloudflare.mjs`](../scripts/cloudflare.mjs) para gerenciar automaticamente as zonas, registros DNS e modo SSL/TLS do domínio `cadencecode.com.br` e do subdomínio `links.cadencecode.com.br`.

---

## 🔑 1. Configuração de Credenciais no `.env.local`

A Cloudflare possui dois tipos de autenticação. Escolha um:

### Opção A: API Token (Recomendado e mais seguro)
1. Acesse: [dash.cloudflare.com/profile/api-tokens](https://dash.cloudflare.com/profile/api-tokens)
2. Clique em **Create Token** → **Create Custom Token** (ou comece pelo template **Edit zone DNS** e adicione as demais permissões).
3. Configure as **permissões recomendadas** para cobrir DNS, Cache e SSL/TLS via CLI:
   - `Zone > Zone > Read`
   - `Zone > DNS > Edit`
   - `Zone > Cache Purge > Purge`
   - `Zone > Zone Settings > Read`
   - `Zone > Zone Settings > Edit`
4. Em **Zone Resources**, selecione `Include - Specific zone - cadencecode.com.br` (ou `All zones`).
5. Clique em **Continue to summary** e depois **Create Token**.
6. Copie o token gerado e adicione no seu `.env.local` (sem aspas ou com `CLOUDFLARE_API_KEY`):
   ```env
   CLOUDFLARE_API_KEY=seu_token_aqui
   ```

### Opção B: Global API Key
Se você estiver utilizando a Global API Key da conta Cloudflare, é **obrigatório** informar também o e-mail cadastrado na Cloudflare:
```env
CLOUDFLARE_EMAIL=seu-email@exemplo.com
CLOUDFLARE_API_KEY=sua_global_api_key
```

---

## 🛠️ 2. Comandos Disponíveis via Terminal

Você pode rodar via `npm run cf <comando>` ou `node scripts/cloudflare.mjs <comando>`.

### A. Testar Autenticação
Verifica se as credenciais e permissões estão válidas na API da Cloudflare:
```bash
npm run cf verify
```

### B. Listar Zonas da Conta
Mostra todos os domínios registrados na sua conta e seus respectivos IDs:
```bash
npm run cf zones
```

### C. Listar Registros DNS
Mostra todos os apontamentos atuais (`A`, `CNAME`, `TXT`, `MX`) de `cadencecode.com.br` (ou outra zona informada):
```bash
npm run cf dns
npm run cf dns cadencecode.com.br
```

### D. Criar ou Atualizar Registro `A` (`upsert-a`)
Cria ou atualiza um registro `A` para o nome informado (`links`, `@` ou FQDN completo), validando estritamente o IPv4. Se houver um `CNAME` conflitante (ex.: `cname.vercel-dns.com`) ou registros `A` duplicados para o mesmo FQDN, o script remove os conflitos/duplicatas antes de aplicar o novo apontamento:
```bash
npm run cf upsert-a links 203.0.113.10
npm run cf upsert-a links 203.0.113.10 --proxied
npm run cf upsert-a links 203.0.113.10 cadencecode.com.br --proxied
```

### E. Apontar `links.cadencecode.com.br` para a VPS (`setup-vps`)
Atalho sobre `upsert-a` que aponta `links.<zona>` diretamente para o IPv4 da VPS (removendo o `CNAME` da Vercel se ainda existir) e exibe o checklist pós-virada (SSL/TLS e healthcheck):
```bash
npm run cf setup-vps 203.0.113.10
npm run cf setup-vps 203.0.113.10 --proxied
npm run cf setup-vps 203.0.113.10 cadencecode.com.br --proxied
```

### F. Consultar ou Alterar Modo SSL/TLS (`ssl`)
Consulta ou define o modo SSL/TLS da zona (`strict`, `full`, `flexible` ou `off`). Exige as permissões `Zone > Zone Settings > Read` (consulta) e `Zone > Zone Settings > Edit` (alteração):
```bash
npm run cf ssl
npm run cf ssl cadencecode.com.br
npm run cf ssl cadencecode.com.br strict
```

### G. Configurar `links.cadencecode.com.br` para Vercel (`setup-links`)
Caso precise apontar (ou reverter) o subdomínio `links` para a Vercel em modo **DNS Only** (necessário para emissão do SSL da Vercel):
```bash
npm run cf setup-links
```
*(Opcional: informe outro destino `CNAME` ou zona como argumentos: `npm run cf setup-links outro-cname.com cadencecode.com.br`)*.

### H. Adicionar CNAME Customizado (`add-cname`)
Cria um novo registro `CNAME` na zona:
```bash
npm run cf add-cname subdominio destino.exemplo.com
npm run cf add-cname subdominio destino.exemplo.com --proxied
```

### I. Limpar Cache da Cloudflare (`purge-cache`)
Limpa todo o cache de borda da Cloudflare para o domínio:
```bash
npm run cf purge-cache
```

---

## 🔄 3. Fluxo Seguro de Migração (`cname.vercel-dns.com` → VPS com `Full (Strict)`)

Para migrar `links.cadencecode.com.br` da Vercel para uma VPS Linux (Docker + Caddy/Nginx) sem indisponibilidade nem loops de redirecionamento, siga esta sequência e consulte também o [Guia de Deploy em VPS](./vps-deploy.md) e a CLI [`scripts/vps.mjs`](../scripts/vps.mjs):

1. **Suba e valide a VPS antes da virada de DNS:**
   - Configure `.env.production` na VPS conforme [`docs/vps-deploy.md`](./vps-deploy.md).
   - Use [`scripts/vps.mjs`](../scripts/vps.mjs) (`npm run vps check`, `npm run vps deploy`, `npm run vps status`) para garantir que o container responde `200 OK` em `http://127.0.0.1:${VPS_APP_PORT:-3010}/api/health` e que o proxy reverso (Caddy ou Nginx) está escutando nas portas `80` e `443`.
2. **Inspecione os registros DNS atuais:**
   ```bash
   npm run cf dns cadencecode.com.br
   ```
3. **Aponte `links.cadencecode.com.br` para o IPv4 da VPS:**
   - Se o reverse proxy na VPS ainda precisa emitir o primeiro certificado Let's Encrypt via HTTP-01 (ex.: Caddy recém-configurado), aplique primeiro em **DNS Only** (sem `--proxied`):
     ```bash
     npm run cf setup-vps <IPV4_DA_VPS>
     ```
   - Assim que o certificado TLS do Caddy/Nginx estiver ativo (ou se você já estiver usando Cloudflare Origin Certificate), ative a nuvem laranja (`--proxied`):
     ```bash
     npm run cf setup-vps <IPV4_DA_VPS> --proxied
     ```
   > O comando `setup-vps` remove automaticamente o `CNAME` antigo (`cname.vercel-dns.com`) no mesmo FQDN antes de criar/atualizar o registro `A`.
4. **Garanta SSL/TLS em `Full (Strict)` (`strict`):**
   ```bash
   npm run cf ssl cadencecode.com.br
   npm run cf ssl cadencecode.com.br strict
   ```
   > **Nunca** deixe em `Flexible` quando o proxy reverso da VPS redireciona HTTP → HTTPS; isso causa loop `ERR_TOO_MANY_REDIRECTS` e envia tráfego sem criptografia até a VPS.
5. **Valide propagação, saúde e cron pós-virada:**
   - Limpe o cache de borda se necessário: `npm run cf purge-cache cadencecode.com.br`
   - Confirme o endpoint público: `curl -i https://links.cadencecode.com.br/api/health`
   - Confirme containers e retenção na VPS via [`scripts/vps.mjs`](../scripts/vps.mjs):
     ```bash
     npm run vps status
     npm run vps cron-test
     ```
