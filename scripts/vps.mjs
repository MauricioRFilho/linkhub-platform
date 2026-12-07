#!/usr/bin/env node

/**
 * VPS SSH & Docker Compose Operations CLI for LinkHub Platform
 *
 * Operates a remote Linux VPS over native SSH (`spawnSync` with `shell: false`)
 * without external dependencies or leaking secrets from `.env.local` or `.env.production`.
 *
 * Usage:
 *   node scripts/vps.mjs help
 *   node scripts/vps.mjs check
 *   node scripts/vps.mjs status
 *   node scripts/vps.mjs deploy [--no-pull]
 *   node scripts/vps.mjs logs [lines]
 *   node scripts/vps.mjs cron-test
 */

import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { resolve } from "node:path";

const DEFAULT_USER = "root";
const DEFAULT_PORT = "22";
const DEFAULT_APP_PORT = "3010";
const DEFAULT_APP_DIR = "/opt/linkhub-platform";
const DEFAULT_COMPOSE_FILE = "docker-compose.vps.yml";
const DEFAULT_LOG_LINES = 100;
const MAX_LOG_LINES = 2000;

/**
 * Loads key-value pairs from .env.local without mutating process.env.
 * Why: matches scripts/cloudflare.mjs so local CLI connection settings stay out of Git.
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

/**
 * Parses and strictly validates a TCP port string in range 1..65535.
 * Why: keeps SSH port (VPS_PORT) and loopback HTTP port (VPS_APP_PORT) validation uniform.
 */
function parsePortNumber(rawValue, varName) {
  if (!/^\d+$/.test(rawValue)) {
    throw new Error(`${varName} inválido. Informe um número inteiro entre 1 e 65535.`);
  }
  const parsed = Number(rawValue);
  if (!Number.isInteger(parsed) || parsed < 1 || parsed > 65535) {
    throw new Error(`${varName} inválido. A porta deve estar entre 1 e 65535.`);
  }
  return parsed;
}

/**
 * Validates and normalizes VPS connection and path variables.
 * Why: rejects whitespace, shell metacharacters, and SSH flag injection before
 * passing values to `ssh` or building remote commands.
 */
function loadValidatedConfig() {
  const host = (env.VPS_HOST || "").trim();
  if (!host) {
    throw new Error(
      "VPS_HOST não está definido. Configure VPS_HOST no .env.local ou ambiente antes de executar comandos remotos."
    );
  }
  if (host.startsWith("-") || !/^[a-zA-Z0-9._:-]+$/.test(host)) {
    throw new Error("VPS_HOST inválido. Informe um hostname ou IP válido sem espaços ou caracteres especiais.");
  }

  const user = (env.VPS_USER || DEFAULT_USER).trim();
  if (user.startsWith("-") || !/^[a-zA-Z0-9._-]+$/.test(user)) {
    throw new Error("VPS_USER inválido. Use apenas caracteres POSIX seguros ([a-zA-Z0-9._-]+).");
  }

  const portRaw = (env.VPS_PORT || DEFAULT_PORT).trim();
  const port = parsePortNumber(portRaw, "VPS_PORT");

  const appPortRaw = (env.VPS_APP_PORT || "").trim();
  const appPortExplicit = appPortRaw ? parsePortNumber(appPortRaw, "VPS_APP_PORT") : null;

  let sshKeyPath = null;
  const rawKeyPath = (env.VPS_SSH_KEY || "").trim();
  if (rawKeyPath) {
    if (rawKeyPath.startsWith("-") || /[\x00-\x1f\x7f;|&$`]/.test(rawKeyPath)) {
      throw new Error("VPS_SSH_KEY inválido. Remova caracteres de controle ou prefixo '-'.");
    }
    const expanded =
      rawKeyPath === "~"
        ? homedir()
        : rawKeyPath.startsWith("~/") || rawKeyPath.startsWith("~\\")
          ? resolve(homedir(), rawKeyPath.slice(2))
          : resolve(rawKeyPath);
    if (!existsSync(expanded)) {
      throw new Error("Arquivo configurado em VPS_SSH_KEY não foi encontrado no sistema local.");
    }
    sshKeyPath = expanded;
  }

  const rawAppDir = (env.VPS_APP_DIR || DEFAULT_APP_DIR).trim();
  const appDir = rawAppDir.length > 1 ? rawAppDir.replace(/\/+$/, "") : rawAppDir;
  if (
    !appDir.startsWith("/") ||
    !/^\/[a-zA-Z0-9._-]+(?:\/[a-zA-Z0-9._-]+)*$/.test(appDir) ||
    appDir.split("/").some((segment) => segment === "." || segment === "..")
  ) {
    throw new Error(
      "VPS_APP_DIR inválido. Informe um caminho absoluto POSIX seguro (ex.: /opt/linkhub-platform) sem espaços, '..', ou metacaracteres."
    );
  }

  const composeFile = (env.VPS_COMPOSE_FILE || DEFAULT_COMPOSE_FILE).trim();
  if (
    !composeFile ||
    composeFile.startsWith("/") ||
    composeFile.startsWith("-") ||
    !/^[a-zA-Z0-9._-]+(?:\/[a-zA-Z0-9._-]+)*$/.test(composeFile) ||
    composeFile.split("/").some((segment) => segment === "." || segment === "..")
  ) {
    throw new Error(
      "VPS_COMPOSE_FILE inválido. Informe um caminho relativo seguro (ex.: docker-compose.vps.yml)."
    );
  }

  return {
    host,
    user,
    port,
    appPortExplicit,
    sshKeyPath,
    appDir,
    composeFile,
  };
}

/**
 * Escapes a string with POSIX single quotes for remote shell interpolation.
 * Why: provides defense-in-depth alongside strict config validation.
 */
function shellQuote(value) {
  return `'${String(value).replace(/'/g, "'\\''")}'`;
}

/**
 * Executes a script on the remote VPS using the native `ssh` binary.
 * Why: `shell: false` prevents local shell injection and enforces ConnectTimeout
 * plus BatchMode when running without an interactive TTY.
 */
function runSsh(config, remoteScript) {
  const sshArgs = [
    "-p",
    String(config.port),
    "-o",
    "ConnectTimeout=10",
  ];

  if (!process.stdin.isTTY) {
    sshArgs.push("-o", "BatchMode=yes");
  }

  if (config.sshKeyPath) {
    sshArgs.push("-i", config.sshKeyPath);
  }

  sshArgs.push(`${config.user}@${config.host}`, remoteScript);

  const result = spawnSync("ssh", sshArgs, {
    stdio: "inherit",
    shell: false,
  });

  if (result.error) {
    if (result.error.code === "ENOENT") {
      throw new Error("Binário 'ssh' não encontrado no PATH do sistema.");
    }
    throw new Error(`Falha ao executar ssh: ${result.error.message}`);
  }

  if (result.status !== 0) {
    process.exit(result.status ?? 1);
  }
}

/**
 * Emits POSIX shell lines resolving APP_PORT from explicit config, remote .env.production, or default.
 * Why: lets the VPS host loopback port (default 3010) avoid colliding with existing apps on port 3000.
 */
function buildAppPortResolutionLines(config) {
  if (config.appPortExplicit !== null) {
    return [
      `APP_PORT=${config.appPortExplicit}`,
      'export VPS_APP_PORT="$APP_PORT"',
    ];
  }
  return [
    `APP_PORT=${DEFAULT_APP_PORT}`,
    'if [ -f "$APP_DIR/.env.production" ]; then',
    '  env_port=$(grep -E \'^VPS_APP_PORT=\' "$APP_DIR/.env.production" 2>/dev/null | tail -n 1 | cut -d= -f2- | tr -d \'\\r\' | sed -e \'s/^[[:space:]]*//\' -e \'s/[[:space:]]*$//\' -e \'s/^"//\' -e \'s/"$//\' -e "s/^\'//" -e "s/\'$//" || true)',
    '  case "$env_port" in',
    "    ''|*[!0-9]*) ;;",
    '    *) if [ "$env_port" -ge 1 ] && [ "$env_port" -le 65535 ]; then APP_PORT="$env_port"; fi ;;',
    "  esac",
    "fi",
  ];
}

/**
 * Builds the common remote prelude that validates the app directory and compose file.
 * Why: avoids repeating directory/compose existence checks across status, deploy, logs, and cron-test.
 */
function buildComposePrelude(config) {
  const qAppDir = shellQuote(config.appDir);
  const qCompose = shellQuote(config.composeFile);
  return [
    "set -eu",
    `APP_DIR=${qAppDir}`,
    `COMPOSE_FILE=${qCompose}`,
    'if [ ! -d "$APP_DIR" ]; then echo "❌ Diretório da aplicação não encontrado: $APP_DIR" >&2; exit 1; fi',
    'cd "$APP_DIR"',
    'if [ ! -f "$COMPOSE_FILE" ]; then echo "❌ Arquivo Compose não encontrado: $APP_DIR/$COMPOSE_FILE" >&2; exit 1; fi',
    ...buildAppPortResolutionLines(config),
    'if [ -f ".env.production" ]; then set -- --env-file .env.production -f "$COMPOSE_FILE"; else set -- -f "$COMPOSE_FILE"; fi',
  ];
}

// -------------------------------------------------------------
// Commands
// -------------------------------------------------------------

function printHelp() {
  const hostStatus = (env.VPS_HOST || "").trim() ? "definido" : "ausente";
  const userValue = (env.VPS_USER || "").trim() || `${DEFAULT_USER} (padrão)`;
  const portValue = (env.VPS_PORT || "").trim() || `${DEFAULT_PORT} (padrão)`;
  const appPortValue = (env.VPS_APP_PORT || "").trim() || `${DEFAULT_APP_PORT} (padrão ou .env.production)`;
  const sshKeyStatus = (env.VPS_SSH_KEY || "").trim() ? "configurado" : "padrão ssh";
  const appDirValue = (env.VPS_APP_DIR || "").trim() || `${DEFAULT_APP_DIR} (padrão)`;
  const composeValue = (env.VPS_COMPOSE_FILE || "").trim() || `${DEFAULT_COMPOSE_FILE} (padrão)`;

  console.log(`
🖥️  VPS Operations CLI - LinkHub Platform

Configuração atual (.env.local / ambiente):
  VPS_HOST:         ${hostStatus}
  VPS_USER:         ${userValue}
  VPS_PORT:         ${portValue}
  VPS_APP_PORT:     ${appPortValue}
  VPS_SSH_KEY:      ${sshKeyStatus}
  VPS_APP_DIR:      ${appDirValue}
  VPS_COMPOSE_FILE: ${composeValue}

Comandos disponíveis:
  npm run vps help
    Exibe esta ajuda e o status da configuração local.

  npm run vps check
    Executa diagnóstico read-only na VPS (SO, Docker, diretório, .env.production,
    Git, portas VPS_APP_PORT/80/443 e /api/health) em uma única conexão SSH.

  npm run vps status
    Lista os containers do Docker Compose e testa http://127.0.0.1:<VPS_APP_PORT>/api/health.

  npm run vps deploy [--no-pull]
    Valida .env.production, atualiza o repositório via git pull --ff-only
    (salvo --no-pull), executa docker compose up -d --build e valida /api/health.

  npm run vps logs [lines]
    Exibe as últimas linhas de log do Docker Compose (1..2000, padrão: 100).

  npm run vps cron-test
    Dispara /api/cron/prune-analytics localmente na VPS lendo CRON_SECRET de forma
    isolada no servidor e exibe apenas o status HTTP e o JSON retornado.
`);
}

function runCheck(config) {
  const qAppDir = shellQuote(config.appDir);
  const qCompose = shellQuote(config.composeFile);

  const script = [
    `APP_DIR=${qAppDir}`,
    `COMPOSE_FILE=${qCompose}`,
    ...buildAppPortResolutionLines(config),
    'echo "=== Sistema ==="',
    "uname -srm || true",
    'echo ""',
    'echo "=== Docker ==="',
    "if command -v docker >/dev/null 2>&1; then",
    "  docker --version || true",
    '  docker compose version || echo "docker compose: indisponível"',
    "else",
    '  echo "docker: não instalado"',
    "fi",
    'echo ""',
    'echo "=== Aplicação e Arquivos ==="',
    'if [ -d "$APP_DIR" ]; then',
    '  echo "VPS_APP_DIR ($APP_DIR): exists"',
    '  if [ -f "$APP_DIR/.env.production" ]; then echo ".env.production: exists"; else echo ".env.production: missing"; fi',
    '  if [ -f "$APP_DIR/$COMPOSE_FILE" ]; then echo "compose ($COMPOSE_FILE): exists"; else echo "compose ($COMPOSE_FILE): missing"; fi',
    '  if [ -d "$APP_DIR/.git" ] && command -v git >/dev/null 2>&1; then',
    '    echo ""',
    '    echo "=== Git ==="',
    '    git -C "$APP_DIR" rev-parse --abbrev-ref HEAD || true',
    '    git -C "$APP_DIR" status -sb || true',
    "  fi",
    "else",
    '  echo "VPS_APP_DIR ($APP_DIR): missing"',
    '  echo ".env.production: missing"',
    "fi",
    'echo ""',
    'echo "=== Portas ($APP_PORT, 80, 443) ==="',
    "if command -v ss >/dev/null 2>&1; then",
    '  ss -tln 2>/dev/null | grep -E ":($APP_PORT|80|443)([[:space:]]|$)" || echo "Nenhuma escuta detectada nas portas $APP_PORT, 80 ou 443."',
    "else",
    '  echo "ss indisponível nesta VPS."',
    "fi",
    'echo ""',
    'echo "=== Healthcheck Local ==="',
    "if command -v curl >/dev/null 2>&1; then",
    '  if health_out=$(curl -fsS "http://127.0.0.1:$APP_PORT/api/health" 2>/dev/null); then',
    '    echo "http://127.0.0.1:$APP_PORT/api/health -> $health_out"',
    "  else",
    '    echo "offline / ainda não respondendo em http://127.0.0.1:$APP_PORT/api/health"',
    "  fi",
    "else",
    '  echo "curl indisponível nesta VPS."',
    "fi",
  ].join("\n");

  runSsh(config, script);
}

function runStatus(config) {
  const script = [
    ...buildComposePrelude(config),
    'echo "=== Containers ==="',
    'docker compose "$@" ps',
    'echo ""',
    'echo "=== Healthcheck Local ==="',
    'if health_out=$(curl -fsS "http://127.0.0.1:$APP_PORT/api/health"); then',
    '  echo "✅ http://127.0.0.1:$APP_PORT/api/health -> $health_out"',
    "else",
    '  echo "❌ Falha no healthcheck em http://127.0.0.1:$APP_PORT/api/health" >&2',
    "  exit 1",
    "fi",
  ].join("\n");

  runSsh(config, script);
}

function runDeploy(config, args) {
  let noPull = false;
  for (const arg of args) {
    if (arg === "--no-pull") {
      noPull = true;
      continue;
    }
    throw new Error(`Opção inválida para deploy: "${arg}". Uso: npm run vps deploy [--no-pull]`);
  }

  const lines = [
    ...buildComposePrelude(config),
    'if [ ! -f ".env.production" ]; then echo "❌ .env.production não encontrado em $APP_DIR. Crie-o antes do deploy." >&2; exit 1; fi',
  ];

  if (!noPull) {
    lines.push(
      'echo "🔄 Atualizando código-fonte (git fetch + pull --ff-only)..."',
      "git fetch --all --prune",
      "git pull --ff-only"
    );
  } else {
    lines.push('echo "⏭️ Pulando git pull (--no-pull)."');
  }

  lines.push(
    'echo "🐳 Construindo e subindo containers via Docker Compose..."',
    'docker compose "$@" up -d --build',
    'echo "🩺 Verificando /api/health..."',
    "ok=0",
    "for i in 1 2 3 4 5 6 7 8 9 10; do",
    '  if health_out=$(curl -fsS "http://127.0.0.1:$APP_PORT/api/health" 2>/dev/null); then',
    '    echo "✅ Deploy saudável (tentativa $i): $health_out"',
    "    ok=1",
    "    break",
    "  fi",
    '  echo "⏳ Aguardando aplicação responder (tentativa $i/10)..."',
    "  sleep 2",
    "done",
    'if [ "$ok" -ne 1 ]; then',
    '  echo "❌ Aplicação não respondeu em http://127.0.0.1:$APP_PORT/api/health após o deploy." >&2',
    '  docker compose "$@" ps || true',
    "  exit 1",
    "fi"
  );

  runSsh(config, lines.join("\n"));
}

function runLogs(config, args) {
  if (args.length > 1) {
    throw new Error("Uso: npm run vps logs [lines]");
  }
  const rawLines = args[0] === undefined ? String(DEFAULT_LOG_LINES) : args[0].trim();
  if (!/^\d+$/.test(rawLines)) {
    throw new Error(`Quantidade de linhas inválida: "${rawLines}". Informe um inteiro entre 1 e ${MAX_LOG_LINES}.`);
  }
  const count = Number(rawLines);
  if (!Number.isInteger(count) || count < 1 || count > MAX_LOG_LINES) {
    throw new Error(`Quantidade de linhas fora do intervalo: ${count}. Use entre 1 e ${MAX_LOG_LINES}.`);
  }

  const script = [
    ...buildComposePrelude(config),
    `docker compose "$@" logs --tail=${count} --no-color`,
  ].join("\n");

  runSsh(config, script);
}

function runCronTest(config, args) {
  if (args.length > 0) {
    throw new Error("Uso: npm run vps cron-test");
  }

  // Never print CRON_SECRET; read it inside remote container/subshell and feed curl via stdin (-K -).
  const script = [
    ...buildComposePrelude(config),
    'secret=""',
    "if command -v docker >/dev/null 2>&1; then",
    '  service_name="linkhub"',
    '  if ! docker compose "$@" ps --services 2>/dev/null | grep -qx "linkhub"; then',
    '    first_service=$(docker compose "$@" ps --services 2>/dev/null | head -n 1 || true)',
    '    if [ -n "$first_service" ]; then service_name="$first_service"; fi',
    "  fi",
    '  if [ -n "$service_name" ]; then',
    '    secret=$(docker compose "$@" exec -T "$service_name" sh -c \'printf "%s" "${CRON_SECRET:-}"\' 2>/dev/null || true)',
    "  fi",
    "fi",
    'if [ -z "$secret" ] && [ -f ".env.production" ]; then',
    '  secret=$(grep -E \'^CRON_SECRET=\' .env.production | tail -n 1 | cut -d= -f2- | tr -d \'\\r\' | sed -e \'s/^[[:space:]]*//\' -e \'s/[[:space:]]*$//\' -e \'s/^"//\' -e \'s/"$//\' -e "s/^\'//" -e "s/\'$//")',
    "fi",
    'if [ -z "$secret" ]; then',
    '  echo "❌ CRON_SECRET não encontrado no container nem em .env.production." >&2',
    "  exit 1",
    "fi",
    'escaped_secret=$(printf \'%s\' "$secret" | sed \'s/\\\\/\\\\\\\\/g; s/"/\\\\"/g\')',
    "unset secret",
    "if ! response=$(",
    '  printf \'header = "Authorization: Bearer %s"\\n\' "$escaped_secret" |',
    '  curl -sS -w \'\\n__HTTP_STATUS__:%{http_code}\' -K - "http://127.0.0.1:$APP_PORT/api/cron/prune-analytics"',
    "); then",
    "  unset escaped_secret",
    '  echo "❌ Falha ao chamar http://127.0.0.1:$APP_PORT/api/cron/prune-analytics." >&2',
    "  exit 1",
    "fi",
    "unset escaped_secret",
    "http_status=$(printf '%s\\n' \"$response\" | sed -n 's/^__HTTP_STATUS__://p' | tail -n 1)",
    "body=$(printf '%s\\n' \"$response\" | sed '/^__HTTP_STATUS__:/d')",
    'echo "HTTP Status: $http_status"',
    'printf "%s\\n" "$body"',
    'if [ "$http_status" != "200" ]; then exit 1; fi',
  ].join("\n");

  runSsh(config, script);
}

// -------------------------------------------------------------
// CLI Runner
// -------------------------------------------------------------
const [cmd, ...restArgs] = process.argv.slice(2);

if (!cmd || cmd === "help" || cmd === "--help" || cmd === "-h") {
  printHelp();
  process.exit(0);
}

try {
  const config = loadValidatedConfig();
  switch (cmd) {
    case "check":
      if (restArgs.length > 0) {
        throw new Error("Uso: npm run vps check");
      }
      runCheck(config);
      break;
    case "status":
      if (restArgs.length > 0) {
        throw new Error("Uso: npm run vps status");
      }
      runStatus(config);
      break;
    case "deploy":
      runDeploy(config, restArgs);
      break;
    case "logs":
      runLogs(config, restArgs);
      break;
    case "cron-test":
      runCronTest(config, restArgs);
      break;
    default:
      console.error(`❌ Comando desconhecido: "${cmd}"`);
      printHelp();
      process.exit(1);
  }
} catch (err) {
  console.error(`\n❌ Falha na operação VPS: ${err.message}`);
  process.exit(1);
}
