/**
 * Google Sheets through a service account, with no Google library: a JWT signed with node:crypto (RS256) is traded
 * for an access token, then rows go in with the Sheets API `values:append`.
 *
 * Setup: create a service account in Google Cloud, turn on the Google Sheets API, download its JSON key and put the
 * whole JSON in GOOGLE_SERVICE_ACCOUNT_JSON. Share the Sheet with the service account's email (Editor).
 */
import { createSign } from "node:crypto";

export type ServiceAccount = { client_email: string; private_key: string };

const SCOPE = "https://www.googleapis.com/auth/spreadsheets";
const TOKEN_URL = "https://oauth2.googleapis.com/token";

const b64url = (b: Buffer | string) => Buffer.from(b).toString("base64url");

/** The service account from GOOGLE_SERVICE_ACCOUNT_JSON, or null when it is not set or not a key. */
export function serviceAccount(raw = process.env.GOOGLE_SERVICE_ACCOUNT_JSON): ServiceAccount | null {
  if (!raw?.trim()) return null;
  try {
    const j = JSON.parse(raw) as Partial<ServiceAccount>;
    if (!j.client_email || !j.private_key) return null;
    // A key pasted into a one-line env often carries "\n" as two characters.
    return { client_email: j.client_email, private_key: j.private_key.replace(/\\n/g, "\n") };
  } catch {
    return null;
  }
}

/** The signed JWT Google trades for an access token. */
export function jwtAssertion(sa: ServiceAccount, nowSeconds = Math.floor(Date.now() / 1000)): string {
  const head = b64url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const claim = b64url(JSON.stringify({ iss: sa.client_email, scope: SCOPE, aud: TOKEN_URL, iat: nowSeconds, exp: nowSeconds + 3600 }));
  const signature = createSign("RSA-SHA256").update(`${head}.${claim}`).sign(sa.private_key);
  return `${head}.${claim}.${b64url(signature)}`;
}

let cached: { email: string; token: string; until: number } | null = null;

async function accessToken(sa: ServiceAccount): Promise<string> {
  if (cached && cached.email === sa.client_email && cached.until > Date.now()) return cached.token;
  const res = await fetch(TOKEN_URL, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: jwtAssertion(sa) }),
    signal: AbortSignal.timeout(15_000),
  });
  const j = (await res.json().catch(() => null)) as { access_token?: string; expires_in?: number; error_description?: string; error?: string } | null;
  if (!res.ok || !j?.access_token) throw new Error(`Google sign-in failed: ${j?.error_description || j?.error || res.status}`);
  cached = { email: sa.client_email, token: j.access_token, until: Date.now() + ((j.expires_in ?? 3600) - 120) * 1000 };
  return j.access_token;
}

async function sheets(sa: ServiceAccount, sheetId: string, path: string, init?: RequestInit): Promise<Record<string, unknown>> {
  const res = await fetch(`https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(sheetId)}/${path}`, {
    ...init,
    headers: { authorization: `Bearer ${await accessToken(sa)}`, "content-type": "application/json" },
    signal: AbortSignal.timeout(15_000),
  });
  const j = (await res.json().catch(() => null)) as { error?: { message?: string } } | null;
  if (res.status === 403 || res.status === 404) throw new Error(`Google cannot open the Sheet. Share it with ${sa.client_email} as Editor and check the Sheet id.`);
  if (!res.ok) throw new Error(`Google Sheets: ${j?.error?.message || res.status}`);
  return (j ?? {}) as Record<string, unknown>;
}

/** True when the first sheet has nothing in A1 — the header row is not there yet. */
export async function sheetIsEmpty(sa: ServiceAccount, sheetId: string): Promise<boolean> {
  const r = await sheets(sa, sheetId, `values/${encodeURIComponent("A1:A1")}`);
  return !Array.isArray(r.values) || r.values.length === 0;
}

/** Appends rows to the first sheet. RAW: a cell is stored as text, never run as a formula. */
export async function appendRows(sa: ServiceAccount, sheetId: string, rows: string[][]): Promise<void> {
  await sheets(sa, sheetId, `values/${encodeURIComponent("A1")}:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`, {
    method: "POST",
    body: JSON.stringify({ values: rows }),
  });
}
