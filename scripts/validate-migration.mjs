import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { setTimeout } from "node:timers/promises";

const name = `linkhub-migration-test-${process.pid}-${Date.now()}`;
function docker(args, input) {
  const result = spawnSync("docker", args, { input, encoding: "utf8" });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(result.stderr || result.stdout);
  return result.stdout;
}
let started = false;
try {
  docker(["run", "--rm", "-d", "--name", name, "-e", "POSTGRES_PASSWORD=local-migration-test", "postgres:17-alpine"]);
  started = true;
  let ready = false;
  let consecutiveReadyChecks = 0;
  for (let i = 0; i < 60; i++) {
    const check = spawnSync("docker", ["exec", name, "psql", "-U", "postgres", "-tA", "-c", "SELECT 1"], { encoding: "utf8" });
    if (check.status === 0 && check.stdout.trim() === "1") {
      consecutiveReadyChecks += 1;
      if (consecutiveReadyChecks === 2) { ready = true; break; }
    } else {
      consecutiveReadyChecks = 0;
    }
    await setTimeout(500);
  }
  if (!ready) throw new Error("Test PostgreSQL did not become ready.");
  for (const path of [
    "scripts/fixtures/supabase-platform.sql",
    "supabase/migrations/20261002120000_initial_schema.sql",
    "supabase/migrations/20261002130000_add_editorial_theme.sql",
    "supabase/migrations/20261007120000_dynamic_blocks.sql",
    "supabase/migrations/20261014120000_custom_domains.sql",
    "supabase/migrations/20261124120000_secure_analytics_rpc.sql",
    "supabase/migrations/20261124130000_analytics_retention.sql",
    "supabase/migrations/20261124140000_require_adult_declaration.sql",
    "supabase/migrations/20261127100000_add_contact_block.sql",
    "supabase/migrations/20261203110000_public_profile_rpc.sql",
    "supabase/migrations/20261204200000_profile_views_and_media.sql",
    "supabase/tests/initial_schema.sql",
    "supabase/tests/dynamic_blocks.sql",
    "supabase/tests/custom_domains.sql",
    "supabase/tests/profile_views_and_media.sql",
  ]) {
    try {
      docker(["exec", "-i", name, "psql", "-U", "postgres", "-v", "ON_ERROR_STOP=1"], readFileSync(path, "utf8"));
    } catch (error) {
      throw new Error(`Failed while applying ${path}: ${error instanceof Error ? error.message : String(error)}`);
    }
  }
  console.log("PASS: migration, RLS, grants, onboarding defaults, reserved names, avatars, cascades, dynamic blocks, scheduling, analytics retention and custom domains.");
} finally {
  if (started) docker(["stop", name]);
}
