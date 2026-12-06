/**
 * A lead in one shape, whatever sent it. Pure, no imports: the webhook, the deliveries, the CSV export and the tests
 * use the same functions.
 *
 * Two payloads reach /webhooks/leads:
 *   - from Apiway Lead Transfer: { event: "lead", lead: { id, source, receivedAt, fields, form, page, ad, organic } }
 *   - from any form or tool:     { fields: {...}, source?, form?, id? }
 */

export type Lead = {
  /** The lead's own id at its source; "" when the sender has none. */
  id: string;
  source: string;
  receivedAt: string;
  name: string;
  email: string;
  phone: string;
  /** Everything the person filled in, as text. */
  fields: Record<string, string>;
  formId: string | null;
  formName: string;
  pageName: string;
  adName: string;
  campaign: string;
  adset: string;
  organic: boolean;
};

export const STATUSES = ["new", "contacted", "won", "lost"] as const;
export type LeadStatus = (typeof STATUSES)[number];

const MAX_FIELDS = 60;
const MAX_VALUE = 2000;

const obj = (v: unknown): Record<string, unknown> | null => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : null);
const str = (v: unknown, max = 300): string => (typeof v === "string" || typeof v === "number" || typeof v === "boolean" ? String(v).trim().slice(0, max) : "");

/** The form's fields as text: nested values and empty ones are dropped, keys trimmed. */
function textFields(raw: Record<string, unknown>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(raw)) {
    const key = k.trim().slice(0, 100);
    const value = str(v, MAX_VALUE);
    if (!key || !value) continue;
    out[key] = value;
    if (Object.keys(out).length >= MAX_FIELDS) break;
  }
  return out;
}

const pick = (f: Record<string, string>, ...keys: string[]) => keys.map((k) => f[k]).find(Boolean) ?? "";

/** The person's name: full_name, else name, else first_name + last_name. */
export function leadName(f: Record<string, string>): string {
  return pick(f, "full_name", "fullName", "name") || [pick(f, "first_name", "firstName"), pick(f, "last_name", "lastName")].filter(Boolean).join(" ");
}

/** Either payload → one lead. Null when there is nothing a person filled in. */
export function normalizeLead(body: unknown, now: Date = new Date()): Lead | null {
  const root = obj(body);
  if (!root) return null;
  const fromApiway = root.event === "lead" && obj(root.lead);
  const src = fromApiway ? (obj(root.lead) as Record<string, unknown>) : root;
  const rawFields = obj(src.fields);
  if (!rawFields) return null;
  const fields = textFields(rawFields);
  if (!Object.keys(fields).length) return null;

  const form = obj(src.form);
  const page = obj(src.page);
  const ad = obj(src.ad);
  const when = str(src.receivedAt) ? new Date(str(src.receivedAt)) : now;
  return {
    id: str(src.id, 200),
    source: (str(src.source, 40) || (fromApiway ? "apiway" : "webhook")).toLowerCase(),
    receivedAt: (Number.isNaN(when.getTime()) ? now : when).toISOString(),
    name: leadName(fields).slice(0, 200),
    email: pick(fields, "email", "work_email", "e-mail").toLowerCase().slice(0, 200),
    phone: pick(fields, "phone_number", "phone", "mobile", "work_phone_number").slice(0, 60),
    fields,
    formId: form ? str(form.id, 200) || null : null,
    formName: form ? str(form.name) : str(src.form),
    pageName: page ? str(page.name) : "",
    adName: ad ? str(ad.name) : "",
    campaign: ad ? str(ad.campaign) : str(src.campaign),
    adset: ad ? str(ad.adset) : "",
    organic: src.organic === true,
  };
}

/**
 * The same lead is kept once: by its source id when it has one, else by email + phone on the same day (a person who
 * sends the form twice in a day). Null when there is nothing to tell two leads apart — then every one is kept.
 */
export function dedupeKey(lead: Pick<Lead, "id" | "source" | "email" | "phone" | "receivedAt">): string | null {
  if (lead.id) return `${lead.source}:${lead.id}`;
  const email = lead.email.trim().toLowerCase();
  const phone = lead.phone.replace(/[^\d]/g, "");
  if (!email && !phone) return null;
  return `contact:${email}|${phone}|${lead.receivedAt.slice(0, 10)}`;
}

/** Fields already in their own column: not repeated under «Other fields». */
const SHOWN = new Set(["full_name", "fullName", "name", "first_name", "firstName", "last_name", "lastName", "email", "phone_number", "phone"]);

export const SHEET_HEADER = ["Received at", "Name", "Email", "Phone", "Form", "Campaign", "Source", "Other fields"];

/** One row for Google Sheets, in the order of SHEET_HEADER. */
export function sheetRow(lead: Lead): string[] {
  const other = Object.entries(lead.fields)
    .filter(([k]) => !SHOWN.has(k))
    .map(([k, v]) => `${k}: ${v}`)
    .join("\n");
  return [lead.receivedAt.replace("T", " ").slice(0, 19), lead.name, lead.email, lead.phone, lead.formName, lead.campaign, lead.source, other];
}

/** A Google Sheet's id from its id or from its full address. */
export function sheetIdFrom(input: string): string {
  const s = input.trim();
  const m = s.match(/\/spreadsheets\/d\/([A-Za-z0-9_-]+)/);
  return m ? m[1] : /^[A-Za-z0-9_-]{20,}$/.test(s) ? s : "";
}

/**
 * One CSV cell. A cell that a spreadsheet would run as a formula (it starts with = + - @, a tab or a return) gets a
 * leading apostrophe; plain numbers and phone numbers (+1 555 010-0101) are left as they are.
 */
export function csvCell(value: unknown): string {
  let s = value == null ? "" : String(value);
  if (/^[=+\-@\t\r]/.test(s) && !/^[+-]?[\d\s().-]+$/.test(s)) s = `'${s}`;
  return /[",\n\r]|^\s|\s$/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function toCsv(rows: unknown[][]): string {
  return rows.map((r) => r.map(csvCell).join(",")).join("\r\n") + "\r\n";
}

/** The message the owner gets in Telegram for a new lead. */
export function leadMessage(lead: Lead): { title: string; text: string } {
  const lines = [lead.email, lead.phone, lead.formName && `Form: ${lead.formName}`, lead.campaign && `Campaign: ${lead.campaign}`];
  for (const [k, v] of Object.entries(lead.fields)) if (!SHOWN.has(k)) lines.push(`${k}: ${v}`);
  return { title: `New lead: ${lead.name || lead.email || lead.phone || "no name"}`, text: lines.filter(Boolean).join("\n") };
}

/** Fills {{name}} and {{first_name}} in the reply template. */
export function fillTemplate(template: string, lead: Pick<Lead, "name">): string {
  const first = lead.name.split(/\s+/)[0] ?? "";
  return template.replace(/\{\{\s*first_name\s*(?:\|([^}]*))?\}\}/g, (_, d) => first || (d ?? "").trim()).replace(/\{\{\s*name\s*(?:\|([^}]*))?\}\}/g, (_, d) => lead.name || (d ?? "").trim());
}

export function newId(): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => "23456789abcdefghijkmnpqrstuvwxyz"[b % 32]).join("");
}
