import assert from "node:assert/strict";
import test from "node:test";
import { hasValidBearerSecret } from "./cron-auth.ts";

test("accepts matching Bearer secret and rejects invalid or missing credentials", () => {
  const valid = new Request("https://linkhub.example/api/cron/keep-alive", {
    headers: { authorization: "Bearer super-secret-token" },
  });
  const wrongToken = new Request("https://linkhub.example/api/cron/keep-alive", {
    headers: { authorization: "Bearer wrong-secret-token!" },
  });
  const wrongLength = new Request("https://linkhub.example/api/cron/keep-alive", {
    headers: { authorization: "Bearer short" },
  });
  const wrongScheme = new Request("https://linkhub.example/api/cron/keep-alive", {
    headers: { authorization: "Basic super-secret-token" },
  });
  const missingHeader = new Request("https://linkhub.example/api/cron/keep-alive");

  assert.equal(hasValidBearerSecret(valid, "super-secret-token"), true);
  assert.equal(hasValidBearerSecret(wrongToken, "super-secret-token"), false);
  assert.equal(hasValidBearerSecret(wrongLength, "super-secret-token"), false);
  assert.equal(hasValidBearerSecret(wrongScheme, "super-secret-token"), false);
  assert.equal(hasValidBearerSecret(missingHeader, "super-secret-token"), false);
  assert.equal(hasValidBearerSecret(valid, ""), false);
  assert.equal(hasValidBearerSecret(valid, undefined), false);
});
