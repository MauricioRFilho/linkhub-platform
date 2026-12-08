const VALID_HOST_HEADER = /^[a-zA-Z0-9.-]+(?::\d{1,5})?$/;

/**
 * Resolves the public origin seen by the client across reverse proxies and standalone Node hosts.
 *
 * Why: behind Nginx/Docker (`HOSTNAME=0.0.0.0`, `PORT=3000`), `new URL(request.url).origin`
 * resolves to `0.0.0.0:3000`, breaking same-origin checks and OAuth redirects.
 */
export function getRequestOrigin(request: Request): string {
  const requestUrl = new URL(request.url);
  const forwardedHost = (
    request.headers.get("x-forwarded-host") ||
    request.headers.get("host") ||
    ""
  )
    .split(",")[0]
    .trim();

  if (forwardedHost && VALID_HOST_HEADER.test(forwardedHost)) {
    const rawProto = (request.headers.get("x-forwarded-proto") || "")
      .split(",")[0]
      .trim()
      .toLowerCase();
    const proto =
      rawProto === "http" || rawProto === "https"
        ? rawProto
        : requestUrl.protocol.replace(":", "");

    try {
      return new URL(`${proto}://${forwardedHost}`).origin;
    } catch {
      // Fall back to requestUrl.origin when header combination is not a valid URL.
    }
  }

  return requestUrl.origin;
}

/** Rejects cross-origin requests for same-site state-changing endpoints. */
export function isSameOriginRequest(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return false;

  try {
    return new URL(origin).origin === getRequestOrigin(request);
  } catch {
    return false;
  }
}

/** Reads small JSON request bodies without buffering an unbounded payload. */
export async function readBodyWithinLimit(request: Request, maxBytes: number): Promise<string | null> {
  const contentLength = request.headers.get("content-length");
  if (contentLength !== null) {
    const declaredLength = Number(contentLength);
    if (!Number.isSafeInteger(declaredLength) || declaredLength < 0 || declaredLength > maxBytes) {
      return null;
    }
  }

  const reader = request.body?.getReader();
  if (!reader) return "";

  const chunks: Uint8Array[] = [];
  let totalBytes = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    totalBytes += value.byteLength;
    if (totalBytes > maxBytes) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }

  const body = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    body.set(chunk, offset);
    offset += chunk.byteLength;
  }

  return new TextDecoder().decode(body);
}
