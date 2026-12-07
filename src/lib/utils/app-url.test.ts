import assert from "node:assert/strict";
import test from "node:test";
import { getPlatformOrigin } from "./app-url.ts";

function withEnv(
  overrides: Record<"NEXT_PUBLIC_APP_URL" | "NEXT_PUBLIC_BASE_URL", string | undefined>,
  fn: () => void
): void {
  const previousAppUrl = process.env.NEXT_PUBLIC_APP_URL;
  const previousBaseUrl = process.env.NEXT_PUBLIC_BASE_URL;

  try {
    if (overrides.NEXT_PUBLIC_APP_URL === undefined) {
      delete process.env.NEXT_PUBLIC_APP_URL;
    } else {
      process.env.NEXT_PUBLIC_APP_URL = overrides.NEXT_PUBLIC_APP_URL;
    }

    if (overrides.NEXT_PUBLIC_BASE_URL === undefined) {
      delete process.env.NEXT_PUBLIC_BASE_URL;
    } else {
      process.env.NEXT_PUBLIC_BASE_URL = overrides.NEXT_PUBLIC_BASE_URL;
    }

    fn();
  } finally {
    if (previousAppUrl === undefined) {
      delete process.env.NEXT_PUBLIC_APP_URL;
    } else {
      process.env.NEXT_PUBLIC_APP_URL = previousAppUrl;
    }

    if (previousBaseUrl === undefined) {
      delete process.env.NEXT_PUBLIC_BASE_URL;
    } else {
      process.env.NEXT_PUBLIC_BASE_URL = previousBaseUrl;
    }
  }
}

test("uses NEXT_PUBLIC_APP_URL and strips trailing slash", () => {
  withEnv(
    {
      NEXT_PUBLIC_APP_URL: "https://app.example.com/",
      NEXT_PUBLIC_BASE_URL: "https://fallback.example.com",
    },
    () => {
      assert.equal(getPlatformOrigin(), "https://app.example.com");
    }
  );
});

test("falls back to NEXT_PUBLIC_BASE_URL without protocol and strips trailing slash", () => {
  withEnv(
    {
      NEXT_PUBLIC_APP_URL: undefined,
      NEXT_PUBLIC_BASE_URL: "links.example.com.br/",
    },
    () => {
      assert.equal(getPlatformOrigin(), "https://links.example.com.br");
    }
  );
});

test("returns default platform origin when env vars are empty or invalid", () => {
  withEnv(
    {
      NEXT_PUBLIC_APP_URL: "   ",
      NEXT_PUBLIC_BASE_URL: "",
    },
    () => {
      assert.equal(getPlatformOrigin(), "https://links.cadencecode.com.br");
    }
  );

  withEnv(
    {
      NEXT_PUBLIC_APP_URL: "http://[invalid-host",
      NEXT_PUBLIC_BASE_URL: undefined,
    },
    () => {
      assert.equal(getPlatformOrigin(), "https://links.cadencecode.com.br");
    }
  );
});
