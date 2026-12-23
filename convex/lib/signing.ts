// HMAC signing shared by both directions (Convex -> n8n and n8n -> Convex).
// signature = "sha256=" + HMAC_SHA256(secret, timestamp + "." + rawBody)

export const TIMESTAMP_HEADER = "x-lendloop-timestamp";
export const SIGNATURE_HEADER = "x-lendloop-signature";
const MAX_AGE_SECONDS = 5 * 60;

export async function sign(
  secret: string,
  timestamp: string,
  rawBody: string,
): Promise<string> {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const mac = await crypto.subtle.sign(
    "HMAC",
    key,
    encoder.encode(`${timestamp}.${rawBody}`),
  );
  const hex = Array.from(new Uint8Array(mac), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
  return `sha256=${hex}`;
}

/** Looks at every character, so timing does not reveal where a mismatch is. */
export function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let difference = 0;
  for (let i = 0; i < a.length; i++) {
    difference |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return difference === 0;
}

export async function signedHeaders(secret: string, rawBody: string) {
  const timestamp = Math.floor(Date.now() / 1000).toString();
  return {
    [TIMESTAMP_HEADER]: timestamp,
    [SIGNATURE_HEADER]: await sign(secret, timestamp, rawBody),
  };
}

export type Verification = { ok: true } | { ok: false; reason: string };

/** `reason` is for server logs only. Never send it back to the caller. */
export async function verify(
  secret: string | undefined,
  headers: Headers,
  rawBody: string,
): Promise<Verification> {
  if (!secret) return { ok: false, reason: "secret is not configured" };
  const timestamp = headers.get(TIMESTAMP_HEADER);
  const signature = headers.get(SIGNATURE_HEADER);
  if (!timestamp || !signature) return { ok: false, reason: "missing headers" };
  if (!/^\d{1,12}$/.test(timestamp)) {
    return { ok: false, reason: "malformed timestamp" };
  }
  const age = Math.abs(Date.now() / 1000 - Number(timestamp));
  if (age > MAX_AGE_SECONDS) return { ok: false, reason: "stale timestamp" };
  const expected = await sign(secret, timestamp, rawBody);
  return constantTimeEqual(expected, signature)
    ? { ok: true }
    : { ok: false, reason: "signature mismatch" };
}
