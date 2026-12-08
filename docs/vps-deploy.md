# Guia de Deploy em VPS (Docker + Cloudflare) — LinkHub

Guia prático para publicar o LinkHub em uma VPS Linux (ex.: Hostinger, HostGator ou similar) usando Docker Compose (`next build` em modo `standalone`), reverse proxy (**Caddy** ou **Nginx**) e proxy SSL da **Cloudflare**.

> **Nota:** Este fluxo preserva intacto o deploy padrão da Vercel (`output` só vira `"standalone"` quando `BUILD_STANDALONE=true` durante o build Docker).

---

## 1. Pré-requisitos na VPS e na Cloudflare

- **VPS Linux** (Ubuntu/Debian recomendado) com acesso SSH e portas **80** e **443** liberadas no firewall (`ufw`/`iptables` e painel da hospedagem).
- **Docker Engine** + plugin **Docker Compose v2** (`docker compose version`).
- **Reverse proxy** instalado no host: **Caddy** (SSL automático) ou **Nginx** (com Certbot/Let's Encrypt ou Cloudflare Origin Certificate).
- **Cloudflare (plano Free)** gerenciando o DNS do domínio da plataforma.
- **Projeto Supabase** remoto com todas as migrations aplicadas (ver seção 6).

---

## 2. Checklist do `.env.production`

Crie o arquivo `.env.production` na raiz do repositório na VPS (nunca faça commit deste arquivo no Git). Baseie-se em [`.env.local.example`](../.env.local.example):

```env
# Supabase (obrigatórias)
NEXT_PUBLIC_SUPABASE_URL=https://seu-projeto.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sua-publishable-key
# Alternativa suportada caso utilize a chave legacy anon do Supabase:
# NEXT_PUBLIC_SUPABASE_ANON_KEY=sua-anon-key
SUPABASE_SERVICE_ROLE_KEY=sua-service-role-key

# URL pública canônica da plataforma (obrigatória)
NEXT_PUBLIC_APP_URL=https://links.cadencecode.com.br

# Hosts reconhecidos como plataforma em src/proxy.ts (separados por vírgula)
# Obrigatório se o domínio na VPS for diferente de links.cadencecode.com.br
PLATFORM_HOSTS=links.cadencecode.com.br,localhost,127.0.0.1

# Feature flags (injetadas em build-time via docker-compose.vps.yml)
NEXT_PUBLIC_SIGNUPS_OPEN=true
NEXT_PUBLIC_CUSTOM_DOMAINS_ENABLED=false

# Segredo dos endpoints /api/cron/* (gere com: openssl rand -hex 32)
CRON_SECRET=gere-um-segredo-longo-e-aleatorio

# Porta HTTP publicada em 127.0.0.1 na VPS (padrão: 3010 para não colidir com outros apps na 3000)
VPS_APP_PORT=3010
```

### Observações importantes sobre variáveis na VPS

- **`BUILD_STANDALONE` é apenas de build-time:** o [`Dockerfile`](../Dockerfile) já define `ENV BUILD_STANDALONE=true` no estágio `builder`. Você **não** precisa colocá-la no `.env.production` nem mantê-la em runtime (e ela **não** deve ficar ativa na Vercel).
- **`VPS_APP_PORT` vs. porta interna `3000`:** `VPS_APP_PORT` altera apenas a porta publicada no loopback do host (`127.0.0.1:${VPS_APP_PORT:-3010}:3000`). **Não** defina `PORT=` no `.env.production` para que o Node.js interno e o `HEALTHCHECK` do container continuem usando `3000`.
- **`VERCEL_TOKEN` e `VERCEL_PROJECT_ID` não são necessários na VPS:** a integração com a API de domínios da Vercel só é usada no deploy da Vercel; na VPS (especialmente com `NEXT_PUBLIC_CUSTOM_DOMAINS_ENABLED=false`), essas variáveis devem ser omitidas.
- **`NEXT_PUBLIC_*` são embutidas no bundle durante o `docker build`:** sempre que alterar qualquer variável `NEXT_PUBLIC_*`, reconstrua a imagem com `--build`.
- **`NEXT_IMAGE_UNOPTIMIZED=true` (opcional):** se quiser desabilitar a otimização de imagens no servidor Next.js (reduzindo uso de CPU/RAM na VPS), passe como variável de build ou `ARG` quando necessário (`next.config.ts` lê `NEXT_IMAGE_UNOPTIMIZED` no build).

---

## 3. Subida da aplicação com Docker Compose

No diretório do projeto na VPS:

```bash
docker compose --env-file .env.production -f docker-compose.vps.yml up -d --build
```

Verifique se o container ficou saudável (`healthy`) usando o endpoint `/api/health`:

```bash
docker compose -f docker-compose.vps.yml ps
curl -i http://127.0.0.1:3010/api/health
```

Resposta esperada: HTTP `200 OK` com `{"ok":true}` e `Cache-Control: no-store`.

> A porta publicada é vinculada exclusivamente a `127.0.0.1:${VPS_APP_PORT:-3010}:3000` (padrão `3010`), evitando conflito com serviços na porta `3000` e exposição direta do Node.js para a internet pública. Todo tráfego externo deve passar pelo reverse proxy.

---

## 4. Reverse Proxy e Cloudflare SSL

### Configuração na Cloudflare (plano Free)

1. Em **DNS → Records**, aponte o registro `A` (ou `CNAME`) do subdomínio/domínio da plataforma para o IP público da VPS com o **Proxy ativo (nuvem laranja / Proxied)**.
2. Em **SSL/TLS → Overview**, selecione **`Full (Strict)`**.
   - **Nunca** use `Flexible` (causa loop de redirecionamento e tráfego HTTP sem criptografia até a VPS).
3. Garanta que o **Always Use HTTPS** esteja habilitado em **SSL/TLS → Edge Certificates**.

### Opção A — Caddy (recomendado pela simplicidade)

O Caddy provisiona e renova o certificado TLS automaticamente (compatível com **Full (Strict)** da Cloudflare) e já encaminha os headers `Host` e `X-Forwarded-*`.

Exemplo de `/etc/caddy/Caddyfile`:

```caddyfile
links.cadencecode.com.br {
    encode gzip zstd

    # Alinhe a porta com VPS_APP_PORT do .env.production (padrão: 3010)
    reverse_proxy 127.0.0.1:3010 {
        health_uri /api/health
        health_interval 30s
    }
}
```

Aplique com:

```bash
sudo systemctl reload caddy
```

> **Dica:** Se o proxy laranja da Cloudflare já estiver ativo durante a primeira emissão do certificado ACME pelo Caddy, o desafio HTTP-01 costuma funcionar pela porta 80 desde que a Cloudflare não force redirecionamento antes de concluir ou use o módulo DNS-01/Origin Certificate. Alternativamente, desative temporariamente a nuvem laranja (`DNS Only`) até o Caddy emitir o certificado e reative em seguida.

### Opção B — Nginx + Certbot (ou Cloudflare Origin Certificate)

Exemplo de server block em `/etc/nginx/sites-available/linkhub.conf`:

```nginx
server {
    listen 80;
    server_name links.cadencecode.com.br;
    return 301 https://$host$request_uri;
}

server {
    listen 443 ssl http2;
    server_name links.cadencecode.com.br;

    # Certificado Let's Encrypt (Certbot) ou Cloudflare Origin Certificate
    ssl_certificate     /etc/letsencrypt/live/links.cadencecode.com.br/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/links.cadencecode.com.br/privkey.pem;

    location / {
        proxy_pass http://127.0.0.1:3010; # Alinhe com VPS_APP_PORT do .env.production (padrão: 3010)
        proxy_http_version 1.1;

        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_set_header X-Forwarded-Host $host;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";

        # Evita "502 Bad Gateway" (upstream sent too big header) nos cabeçalhos Set-Cookie do Supabase OAuth (/callback)
        proxy_buffer_size 128k;
        proxy_buffers 4 256k;
        proxy_busy_buffers_size 256k;
    }
}
```

Teste e recarregue o Nginx:

```bash
sudo nginx -t && sudo systemctl reload nginx
```

---

## 5. Crontab Linux diário (substituindo Vercel Crons)

Na Vercel, os agendamentos ficam em [`vercel.json`](../vercel.json). Na VPS, configure o `crontab` do sistema para chamar os endpoints locais autenticados pelo mesmo `CRON_SECRET` do `.env.production`:

- **`/api/cron/prune-analytics`** (`0 3 * * *`) — remove eventos de analytics com mais de 12 meses (`prune_expired_section_clicks` e `prune_expired_profile_views`).
- **`/api/cron/keep-alive`** (`0 15 * * *`) — executa consulta leve em `profiles` para evitar pausa automática no plano Free do Supabase.

Abra o crontab (`crontab -e`) e adicione (ajuste `/opt/linkhub/.env.production` para o caminho real do projeto na VPS):

```cron
CRON_TZ=UTC
SHELL=/bin/bash

0 3 * * * set -a && source /opt/linkhub/.env.production && set +a && curl -fsS -H "Authorization: Bearer $CRON_SECRET" "http://127.0.0.1:${VPS_APP_PORT:-3010}/api/cron/prune-analytics" >/dev/null
0 15 * * * set -a && source /opt/linkhub/.env.production && set +a && curl -fsS -H "Authorization: Bearer $CRON_SECRET" "http://127.0.0.1:${VPS_APP_PORT:-3010}/api/cron/keep-alive" >/dev/null
```

> **Teste manual imediato:**
> ```bash
> set -a && source .env.production && set +a
> curl -i -H "Authorization: Bearer $CRON_SECRET" "http://127.0.0.1:${VPS_APP_PORT:-3010}/api/cron/keep-alive"
> ```

---

## 6. Migrations no Supabase remoto

Antes de liberar tráfego na VPS, confirme que **todas** as migrations em `supabase/migrations/` foram aplicadas no projeto Supabase remoto, **incluindo** a migration mais recente:

- `20261204200000_profile_views_and_media.sql` (tabela `profile_views`, RPC `track_profile_view` e bucket/políticas de mídia dos blocos).

Se você gerencia o projeto via Supabase CLI:

```bash
npx supabase db push
```

Caso aplique manualmente pelo **SQL Editor** do painel do Supabase, execute os arquivos de `supabase/migrations/` em ordem cronológica até `20261204200000_profile_views_and_media.sql`.

---

## 7. Atualizações futuras na VPS

Sempre que atualizar o código-fonte via `git pull`:

```bash
git pull origin main
docker compose --env-file .env.production -f docker-compose.vps.yml up -d --build
docker image prune -f
```
