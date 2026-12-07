#!/usr/bin/env node

/**
 * Cloudflare DNS & Zone Manager for LinkHub Platform
 *
 * Automates DNS and SSL/TLS configuration for cadencecode.com.br and links.cadencecode.com.br.
 * Reads CLOUDFLARE_API_KEY (or CLOUDFLARE_API_TOKEN) from .env.local without exposing secrets.
 *
 * Usage:
 *   node scripts/cloudflare.mjs verify
 *   node scripts/cloudflare.mjs zones
 *   node scripts/cloudflare.mjs dns [zone_name]
 *   node scripts/cloudflare.mjs setup-links [target_cname] [zone_name]
 *   node scripts/cloudflare.mjs add-cname <name> <target> [--proxied]
 *   node scripts/cloudflare.mjs upsert-a <name> <ipv4> [zone_name] [--proxied]
 *   node scripts/cloudflare.mjs setup-vps <ipv4> [zone_name] [--proxied]
 *   node scripts/cloudflare.mjs ssl [zone_name] [mode]
 *   node scripts/cloudflare.mjs purge-cache [zone_name]
 *   node scripts/cloudflare.mjs help
 */

import { readFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";

const DEFAULT_ZONE = "cadencecode.com.br";
const ALLOWED_SSL_MODES = ["strict", "full", "flexible", "off"];

/**
 * Loads key-value pairs from .env.local without mutating process.env.
 * Why: lets developers keep local CLI tokens out of shell history and Git.
 */
function loadEnv() {
  const envPath = resolve(process.cwd(), ".env.local");
  if (!existsSync(envPath)) return {};
  const content = readFileSync(envPath, "utf8");
  const env = {};
  for (const line of content.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const idx = trimmed.indexOf("=");
    if (idx !== -1) {
      const key = trimmed.slice(0, idx).trim();
      let val = trimmed.slice(idx + 1).trim();
      val = val.replace(/^["']|["']$/g, "").trim();
      env[key] = val;
    }
  }
  return env;
}

const env = { ...loadEnv(), ...process.env };
const apiToken = (env.CLOUDFLARE_API_TOKEN || "").replace(/^bearer\s+/i, "").trim();
const apiKey = (env.CLOUDFLARE_API_KEY || "").replace(/^bearer\s+/i, "").trim();
const rawKey = apiToken || apiKey;
const email = env.CLOUDFLARE_EMAIL ? env.CLOUDFLARE_EMAIL.trim() : null;

// Determines whether to use Bearer token or Global API Key
let authMode = apiToken ? "token" : (email && apiKey.length === 37 ? "global" : "token");

/**
 * Ensures Cloudflare credentials exist before executing API-backed commands.
 * Why: keeps `help` usable without credentials while failing fast on API operations.
 */
function requireCredentials() {
  if (!rawKey) {
    console.error("❌ Erro: CLOUDFLARE_API_KEY ou CLOUDFLARE_API_TOKEN não foi encontrada no arquivo .env.local");
    console.error("Adicione no seu .env.local: CLOUDFLARE_API_KEY=seu_token");
    process.exit(1);
  }
}

function getHeaders() {
  if (authMode === "global" && email) {
    return {
      "X-Auth-Key": apiKey,
      "X-Auth-Email": email,
      "Content-Type": "application/json",
    };
  }
  return {
    Authorization: `Bearer ${rawKey}`,
    "Content-Type": "application/json",
  };
}

async function cfFetch(path, options = {}) {
  const url = `https://api.cloudflare.com/client/v4${path}`;
  const res = await fetch(url, {
    ...options,
    headers: { ...getHeaders(), ...(options.headers || {}) },
  });
  const text = await res.text();
  let data;
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    throw new Error(`Cloudflare API error (${res.status}): resposta inválida não-JSON.`);
  }
  if (!res.ok || !data.success) {
    const errMsgs = (data.errors || []).map((e) => `${e.code}: ${e.message}`).join(", ");
    throw new Error(`Cloudflare API error (${res.status}): ${errMsgs || res.statusText || "erro desconhecido"}`);
  }
  return data.result;
}

/**
 * Strictly validates an IPv4 address with four decimal octets between 0 and 255.
 * Why: rejects whitespace, CIDR slashes, ports, and malformed inputs before
 * mutating Cloudflare DNS A records.
 */
function isValidIpv4(ip) {
  if (typeof ip !== "string") return false;
  const octets = ip.split(".");
  if (octets.length !== 4) return false;
  return octets.every((octet) => {
    if (!/^(?:0|[1-9]\d{0,2})$/.test(octet)) return false;
    const value = Number(octet);
    return Number.isInteger(value) && value >= 0 && value <= 255;
  });
}

/**
 * Separates positional CLI arguments from the optional `--proxied` flag.
 * Why: allows `--proxied` to be passed before or after optional parameters like zone_name.
 */
function parseProxiedArgs(args) {
  let proxied = false;
  const positionals = [];
  for (const arg of args) {
    if (arg === "--proxied") {
      proxied = true;
      continue;
    }
    if (arg.startsWith("--")) {
      throw new Error(`Opção desconhecida: ${arg}`);
    }
    positionals.push(arg);
  }
  return { positionals, proxied };
}

/**
 * Resolves a DNS label or "@" into its canonical FQDN inside a zone.
 * Why: Cloudflare queries and conflict checks must match exact FQDNs regardless of
 * whether the caller passed "@", a subdomain label, or the full hostname.
 */
function resolveFqdn(name, zoneName) {
  const cleanZone = zoneName.trim().toLowerCase().replace(/\.+$/, "");
  const cleanName = String(name || "").trim().toLowerCase().replace(/\.+$/, "");
  if (!cleanName || /\s/.test(cleanName)) {
    throw new Error(`Nome de registro DNS inválido: "${name}"`);
  }
  if (cleanName === "@" || cleanName === cleanZone) {
    return cleanZone;
  }
  if (cleanName.endsWith(`.${cleanZone}`)) {
    return cleanName;
  }
  return `${cleanName}.${cleanZone}`;
}

/**
 * Formats Cloudflare proxy status consistently across DNS commands.
 * Why: avoids duplicating status label formatting in DNS listing and upsert output.
 */
function formatProxyStatus(proxied) {
  return proxied ? "🟠 Proxy" : "⚪ DNS Only";
}

// -------------------------------------------------------------
// Commands
// -------------------------------------------------------------

async function verifyToken() {
  console.log("🔐 Verificando autenticação na Cloudflare...");
  try {
    if (authMode === "token") {
      const res = await cfFetch("/user/tokens/verify");
      console.log(`✅ API Token válido! Status: ${res.status} (ID: ${res.id})`);
      return true;
    } else {
      const user = await cfFetch("/user");
      console.log(`✅ Global API Key válida para a conta: ${user.email} (ID: ${user.id})`);
      return true;
    }
  } catch (err) {
    // If token mode failed and we have email + apiKey, try falling back to global key
    if (authMode === "token" && email && apiKey) {
      try {
        authMode = "global";
        const user = await cfFetch("/user");
        console.log(`✅ Global API Key válida para a conta: ${user.email} (ID: ${user.id})`);
        return true;
      } catch {
        authMode = "token"; // restore
      }
    }
    console.error(`\n❌ Falha na verificação: ${err.message}`);
    console.log("\n💡 Dica de configuração na Cloudflare:");
    console.log("1. Se você gerou um **API Token** (Recomendado):");
    console.log("   - Acesse: https://dash.cloudflare.com/profile/api-tokens");
    console.log("   - Clique em 'Create Token' -> use o template 'Edit zone DNS' ou personalizado.");
    console.log("   - Em 'Zone Resources', selecione 'All zones' ou 'cadencecode.com.br'.");
    console.log("   - Cole no .env.local: CLOUDFLARE_API_KEY=seu_token");
    console.log("\n2. Se você está usando sua **Global API Key** antiga:");
    console.log("   - É obrigatório informar o e-mail da conta no .env.local:");
    console.log("     CLOUDFLARE_EMAIL=seu-email@exemplo.com");
    console.log("     CLOUDFLARE_API_KEY=sua_global_api_key");
    return false;
  }
}

async function listZones() {
  console.log("🔍 Buscando zonas na sua conta Cloudflare...\n");
  const zones = await cfFetch("/zones");
  if (!zones || zones.length === 0) {
    console.log("Nenhuma zona encontrada nesta conta.");
    return;
  }
  console.log("--------------------------------------------------------------------------------");
  console.log("ID                                 | Nome                 | Status   | Plano");
  console.log("--------------------------------------------------------------------------------");
  for (const z of zones) {
    console.log(`${z.id} | ${z.name.padEnd(20)} | ${z.status.padEnd(8)} | ${z.plan?.name || "Free"}`);
  }
  console.log("--------------------------------------------------------------------------------");
  return zones;
}

async function getZone(zoneName = DEFAULT_ZONE) {
  const zones = await cfFetch(`/zones?name=${encodeURIComponent(zoneName)}`);
  if (!zones || zones.length === 0) {
    throw new Error(`Zona "${zoneName}" não encontrada na conta Cloudflare.`);
  }
  return zones[0];
}

async function listDns(zoneName = DEFAULT_ZONE) {
  const zone = await getZone(zoneName);
  console.log(`📋 Registros DNS para a zona: ${zone.name} (${zone.id})\n`);
  const records = await cfFetch(`/zones/${zone.id}/dns_records?per_page=100`);

  console.log("--------------------------------------------------------------------------------------------------------");
  console.log("Tipo  | Nome                                     | Conteúdo / Alvo                      | Proxy");
  console.log("--------------------------------------------------------------------------------------------------------");
  for (const r of records) {
    const proxied = r.proxied ? "🟠 Ativo" : "⚪ DNS Only";
    console.log(`${r.type.padEnd(5)} | ${r.name.padEnd(40)} | ${r.content.padEnd(36)} | ${proxied}`);
  }
  console.log("--------------------------------------------------------------------------------------------------------");
  return records;
}

async function setupLinks(target = "cname.vercel-dns.com", zoneName = DEFAULT_ZONE) {
  const zone = await getZone(zoneName);
  const fullName = `links.${zone.name}`;
  console.log(`🚀 Configurando CNAME "${fullName}" -> "${target}" na Cloudflare...\n`);

  // Check if record already exists
  const existing = await cfFetch(`/zones/${zone.id}/dns_records?name=${encodeURIComponent(fullName)}`);

  if (existing && existing.length > 0) {
    const rec = existing[0];
    console.log(`ℹ️ Registro já existe (ID: ${rec.id}). Atualizando para "${target}"...`);
    const updated = await cfFetch(`/zones/${zone.id}/dns_records/${rec.id}`, {
      method: "PATCH",
      body: JSON.stringify({
        type: "CNAME",
        name: fullName,
        content: target,
        proxied: false, // DNS Only required for Vercel SSL verification
        ttl: 1, // Auto
      }),
    });
    console.log(`✅ Sucesso! CNAME ${updated.name} atualizado -> ${updated.content} (Proxy: DNS Only)`);
  } else {
    console.log(`➕ Criando novo registro CNAME para ${fullName}...`);
    const created = await cfFetch(`/zones/${zone.id}/dns_records`, {
      method: "POST",
      body: JSON.stringify({
        type: "CNAME",
        name: "links",
        content: target,
        proxied: false, // DNS Only required for Vercel SSL verification
        ttl: 1, // Auto
      }),
    });
    console.log(`✅ Sucesso! CNAME criado: ${created.name} -> ${created.content} (Proxy: DNS Only)`);
  }

  console.log("\n💡 Nota: O proxy está definido como '⚪ DNS Only' (sem nuvem laranja), padrão recomendado pela Vercel para emissão automática de SSL.");
}

async function addCname(name, target, proxied = false, zoneName = DEFAULT_ZONE) {
  const zone = await getZone(zoneName);
  console.log(`➕ Adicionando CNAME "${name}" -> "${target}" (Proxy: ${formatProxyStatus(proxied)})...`);
  const record = await cfFetch(`/zones/${zone.id}/dns_records`, {
    method: "POST",
    body: JSON.stringify({
      type: "CNAME",
      name,
      content: target,
      proxied,
      ttl: 1,
    }),
  });
  console.log(`✅ Registro criado com sucesso: ${record.name} -> ${record.content} (${formatProxyStatus(record.proxied)})`);
}

/**
 * Creates or updates an A record for the given FQDN, clearing conflicting CNAMEs first.
 * Why: migrating from Vercel (CNAME) to a VPS (A) fails unless existing CNAME records
 * on the same hostname are removed prior to creating or updating the A record.
 */
async function upsertA(name, ipv4, zoneName = DEFAULT_ZONE, proxied = false) {
  if (!isValidIpv4(ipv4)) {
    throw new Error(`Endereço IPv4 inválido: "${ipv4}". Use 4 octetos entre 0 e 255 (ex.: 203.0.113.10), sem espaços ou máscara CIDR.`);
  }

  const zone = await getZone(zoneName);
  const fqdn = resolveFqdn(name, zone.name);
  console.log(`🌐 Configurando registro A "${fqdn}" -> "${ipv4}" (${formatProxyStatus(proxied)})...\n`);

  const existing = await cfFetch(`/zones/${zone.id}/dns_records?name=${encodeURIComponent(fqdn)}&per_page=100`);
  const matching = (existing || []).filter((r) => r.name.toLowerCase() === fqdn);

  // Remove any conflicting CNAME on the exact same FQDN (e.g., cname.vercel-dns.com)
  const conflictingCnames = matching.filter((r) => r.type === "CNAME");
  for (const cnameRec of conflictingCnames) {
    console.log(`🗑️ Removendo CNAME conflitante ${cnameRec.name} -> ${cnameRec.content} (ID: ${cnameRec.id})...`);
    await cfFetch(`/zones/${zone.id}/dns_records/${cnameRec.id}`, {
      method: "DELETE",
    });
  }

  const existingARecords = matching.filter((r) => r.type === "A");
  const payload = {
    type: "A",
    name: fqdn,
    content: ipv4,
    proxied: Boolean(proxied),
    ttl: 1, // Auto
  };

  let saved;
  if (existingARecords.length > 0) {
    const [primary, ...duplicates] = existingARecords;
    for (const dup of duplicates) {
      console.log(`🧹 Removendo registro A duplicado ${dup.name} -> ${dup.content} (ID: ${dup.id})...`);
      await cfFetch(`/zones/${zone.id}/dns_records/${dup.id}`, {
        method: "DELETE",
      });
    }
    console.log(`🔄 Atualizando registro A ${primary.name} (ID: ${primary.id}) -> ${ipv4}...`);
    saved = await cfFetch(`/zones/${zone.id}/dns_records/${primary.id}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    });
  } else {
    console.log(`➕ Criando novo registro A ${fqdn} -> ${ipv4}...`);
    saved = await cfFetch(`/zones/${zone.id}/dns_records`, {
      method: "POST",
      body: JSON.stringify(payload),
    });
  }

  console.log(`✅ Registro A aplicado com sucesso!`);
  console.log(`   FQDN:  ${saved.name}`);
  console.log(`   IP:    ${saved.content}`);
  console.log(`   Proxy: ${formatProxyStatus(saved.proxied)}`);
  console.log(`   ID:    ${saved.id}`);
  return saved;
}

/**
 * Points `links.<zone>` to the VPS IPv4 address and prints post-cutover verification steps.
 * Why: standardizes cutting over the platform subdomain from Vercel CNAME to VPS A record.
 */
async function setupVps(ipv4, zoneName = DEFAULT_ZONE, proxied = false) {
  const saved = await upsertA("links", ipv4, zoneName, proxied);

  console.log("\n📋 Próximos passos recomendados:");
  console.log(`1. Verifique o modo SSL/TLS da zona (recomendado "strict" para proxy reverso com HTTPS):`);
  console.log(`   node scripts/cloudflare.mjs ssl ${zoneName}`);
  console.log(`   (Para ativar Full (Strict): node scripts/cloudflare.mjs ssl ${zoneName} strict)`);
  console.log("2. Aguarde a propagação DNS e valide o endpoint de saúde:");
  console.log(`   curl -i https://${saved.name}/api/health`);
  console.log("3. Valide os containers e o cron na VPS:");
  console.log("   npm run vps status");
  if (!saved.proxied) {
    console.log("\n💡 Dica: O registro está em ⚪ DNS Only. Se desejar proteção/CDN da Cloudflare após o certificado TLS do Caddy/Nginx estar emitido, rode novamente com --proxied e SSL/TLS em strict.");
  }
  return saved;
}

/**
 * Reads or updates the zone SSL/TLS encryption mode on Cloudflare.
 * Why: VPS deployments behind Caddy/Nginx require Full (Strict) to avoid redirect loops
 * caused by Flexible mode.
 */
async function manageSsl(zoneName = DEFAULT_ZONE, mode) {
  if (mode !== undefined && !ALLOWED_SSL_MODES.includes(mode)) {
    throw new Error(`Modo SSL/TLS inválido: "${mode}". Valores permitidos: ${ALLOWED_SSL_MODES.join(", ")}.`);
  }

  const zone = await getZone(zoneName);
  const endpoint = `/zones/${zone.id}/settings/ssl`;

  try {
    if (!mode) {
      console.log(`🔒 Consultando modo SSL/TLS da zona ${zone.name}...`);
      const res = await cfFetch(endpoint);
      console.log(`✅ Modo SSL/TLS atual (${zone.name}): ${res.value}`);
      if (typeof res.editable === "boolean") {
        console.log(`   Editável: ${res.editable ? "sim" : "não"}`);
      }
      if (res.modified_on) {
        console.log(`   Modificado em: ${res.modified_on}`);
      }
      if (res.value === "flexible" || res.value === "off") {
        console.log("⚠️ Atenção: para VPS com Caddy/Nginx + HTTPS, recomenda-se 'strict' (Full (Strict)).");
      }
      return res;
    }

    console.log(`🔒 Atualizando modo SSL/TLS da zona ${zone.name} para "${mode}"...`);
    const updated = await cfFetch(endpoint, {
      method: "PATCH",
      body: JSON.stringify({ value: mode }),
    });
    console.log(`✅ Modo SSL/TLS atualizado (${zone.name}): ${updated.value}`);
    if (typeof updated.editable === "boolean") {
      console.log(`   Editável: ${updated.editable ? "sim" : "não"}`);
    }
    if (updated.modified_on) {
      console.log(`   Modificado em: ${updated.modified_on}`);
    }
    if (mode === "flexible" || mode === "off") {
      console.log("⚠️ Atenção: 'flexible'/'off' não criptografa a origem e pode gerar loop HTTPS com Caddy/Nginx. Prefira 'strict'.");
    }
    return updated;
  } catch (err) {
    const msg = err.message || "";
    const isAuthOrPermError =
      msg.includes("(401)") ||
      msg.includes("(403)") ||
      msg.includes("9109") ||
      msg.includes("10000") ||
      /authentication|unauthorized|forbidden|permission/i.test(msg);

    if (isAuthOrPermError) {
      const requiredPerms = mode
        ? "Zone > Zone Settings > Read e Zone > Zone Settings > Edit"
        : "Zone > Zone Settings > Read";
      throw new Error(
        `Sem permissão para ${mode ? "alterar" : "ler"} o modo SSL/TLS de ${zone.name}. ` +
          `Adicione a permissão "${requiredPerms}" ao token configurado em CLOUDFLARE_API_KEY (no .env.local). (${msg})`
      );
    }
    throw err;
  }
}

async function purgeCache(zoneName = DEFAULT_ZONE) {
  const zone = await getZone(zoneName);
  console.log(`🧹 Purgando todo o cache da zona ${zone.name}...`);
  await cfFetch(`/zones/${zone.id}/purge_cache`, {
    method: "POST",
    body: JSON.stringify({ purge_everything: true }),
  });
  console.log(`✅ Cache purgado com sucesso para ${zone.name}!`);
}

function printHelp() {
  console.log(`
🌐 Cloudflare CLI - LinkHub Platform

Comandos disponíveis:
  npm run cf verify
    Verifica se a chave/token e permissões estão funcionando na API.

  npm run cf zones
    Lista todas as zonas e domínios da sua conta Cloudflare.

  npm run cf dns [dominio]
    Lista todos os registros DNS do domínio (padrão: cadencecode.com.br).

  npm run cf setup-links [alvo] [dominio]
    Cria ou atualiza automaticamente o CNAME links.cadencecode.com.br
    apontando para a Vercel (cname.vercel-dns.com) com DNS Only.

  npm run cf add-cname <subdominio> <destino> [dominio] [--proxied]
    Adiciona um registro CNAME customizado.

  npm run cf upsert-a <nome> <ipv4> [dominio] [--proxied]
    Cria ou atualiza um registro A para <nome> (ex.: links ou @), removendo
    qualquer CNAME conflitante e duplicatas A no mesmo FQDN.

  npm run cf setup-vps <ipv4> [dominio] [--proxied]
    Aponta links.<dominio> para o IPv4 da VPS (removendo o CNAME da Vercel
    se existir) e exibe as instruções de SSL/TLS e healthcheck.

  npm run cf ssl [dominio] [strict|full|flexible|off]
    Consulta ou atualiza o modo SSL/TLS da zona (padrão: cadencecode.com.br).

  npm run cf purge-cache [dominio]
    Limpa todo o cache da Cloudflare para o domínio.

  npm run cf help
    Exibe esta ajuda.
`);
}

// -------------------------------------------------------------
// CLI Runner
// -------------------------------------------------------------
const [cmd, ...restArgs] = process.argv.slice(2);

if (!cmd || cmd === "help" || cmd === "--help" || cmd === "-h") {
  printHelp();
  process.exit(0);
}

requireCredentials();

try {
  switch (cmd) {
    case "verify":
      await verifyToken();
      break;
    case "zones":
      await listZones();
      break;
    case "dns":
      await listDns(restArgs[0] || DEFAULT_ZONE);
      break;
    case "setup-links":
      await setupLinks(restArgs[0] || "cname.vercel-dns.com", restArgs[1] || DEFAULT_ZONE);
      break;
    case "add-cname": {
      const { positionals, proxied } = parseProxiedArgs(restArgs);
      if (positionals.length < 2 || positionals.length > 3) {
        console.error("Uso: npm run cf add-cname <subdominio> <destino> [dominio] [--proxied]");
        process.exit(1);
      }
      await addCname(positionals[0], positionals[1], proxied, positionals[2] || DEFAULT_ZONE);
      break;
    }
    case "upsert-a": {
      const { positionals, proxied } = parseProxiedArgs(restArgs);
      if (positionals.length < 2 || positionals.length > 3) {
        console.error("Uso: npm run cf upsert-a <nome> <ipv4> [dominio] [--proxied]");
        process.exit(1);
      }
      await upsertA(positionals[0], positionals[1], positionals[2] || DEFAULT_ZONE, proxied);
      break;
    }
    case "setup-vps": {
      const { positionals, proxied } = parseProxiedArgs(restArgs);
      if (positionals.length < 1 || positionals.length > 2) {
        console.error("Uso: npm run cf setup-vps <ipv4> [dominio] [--proxied]");
        process.exit(1);
      }
      await setupVps(positionals[0], positionals[1] || DEFAULT_ZONE, proxied);
      break;
    }
    case "ssl":
      if (restArgs.length > 2) {
        console.error("Uso: npm run cf ssl [dominio] [strict|full|flexible|off]");
        process.exit(1);
      }
      await manageSsl(restArgs[0] || DEFAULT_ZONE, restArgs[1]);
      break;
    case "purge-cache":
      await purgeCache(restArgs[0] || DEFAULT_ZONE);
      break;
    default:
      printHelp();
      break;
  }
} catch (err) {
  console.error(`\n❌ Falha na operação: ${err.message}`);
  process.exit(1);
}
