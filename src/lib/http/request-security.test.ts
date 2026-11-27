import assert from "node:assert/strict";
import test from "node:test";
import { isSameOriginRequest, readBodyWithinLimit } from "./request-security.ts";

test("accepts state-changing requests only from the same origin", () => {
  const sameOrigin = new Request("https://linkhub.example/api/account", {
    method: "DELETE",
    headers: { origin: "https://linkhub.example" },
  });
  const crossOrigin = new Request("https://linkhub.example/api/account", {
    method: "DELETE",
    headers: { origin: "https://attacker.example" },
  });
  const missingOrigin = new Request("https://linkhub.example/api/account", { method: "DELETE" });

  assert.equal(isSameOriginRequest(sameOrigin), true);
  assert.equal(isSameOriginRequest(crossOrigin), false);
  assert.equal(isSameOriginRequest(missingOrigin), false);
});

test("reads small request bodies and rejects bodies over the byte limit", async () => {
  const smallBody = new Request("https://linkhub.example/api/account", {
    method: "POST",
    body: "{\"accepted\":true}",
  });
  const largeBody = new Request("https://linkhub.example/api/account", {
    method: "POST",
    body: "12345",
  });

  assert.equal(await readBodyWithinLimit(smallBody, 32), "{\"accepted\":true}");
  assert.equal(await readBodyWithinLimit(largeBody, 4), null);
});
