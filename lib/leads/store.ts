/**
 * The app's own tables: `leads`, `deliveries` (where each lead was sent and what went wrong) and `lead_settings`
 * (which deliveries are on, the Sheet id). A lead is always stored before anything is sent.
 */
import { one, query } from "@/lib/db";

import { dedupeKey, newId, STATUSES, type Lead, type LeadStatus } from "./lead";

export type StoredLead = Lead & { rowId: string; status: LeadStatus; note: string; isExample: boolean };
export type DeliveryKind = "sheets" | "telegram" | "email";
export type Delivery = { id: string; leadId: string; leadName: string; kind: DeliveryKind; status: "ok" | "failed"; error: string; attempts: number; updatedAt: string };
export type Settings = { sheets: boolean; telegram: boolean; reply: boolean; sheetId: string; sheetHeaderFor: string };

const iso = (v: unknown) => (v instanceof Date ? v.toISOString() : v == null ? "" : String(v));
const fieldsOf = (v: unknown): Record<string, string> => {
  const o = typeof v === "string" ? (JSON.parse(v) as unknown) : v;
  return o && typeof o === "object" ? (o as Record<string, string>) : {};
};

const sourceId = (key: unknown, source: unknown) => {
  const k = String(key ?? "");
  const prefix = `${String(source ?? "")}:`;
  return k.startsWith(prefix) ? k.slice(prefix.length) : "";
};

const toLead = (r: Record<string, unknown>): StoredLead => ({
  rowId: String(r.id),
  id: sourceId(r.dedupe_key, r.source),
  source: String(r.source ?? ""),
  receivedAt: iso(r.received_at),
  name: String(r.name ?? ""),
  email: String(r.email ?? ""),
  phone: String(r.phone ?? ""),
  fields: fieldsOf(r.fields),
  formId: (r.form_id as string | null) ?? null,
  formName: String(r.form_name ?? ""),
  pageName: String(r.page_name ?? ""),
  adName: String(r.ad_name ?? ""),
  campaign: String(r.campaign ?? ""),
  adset: String(r.adset ?? ""),
  organic: r.organic === true,
  status: (STATUSES as readonly string[]).includes(String(r.status)) ? (r.status as LeadStatus) : "new",
  note: String(r.note ?? ""),
  isExample: r.is_example === true,
});

/** Stores a lead once. Returns its row id, or null when the same lead is already here. */
export async function saveLead(lead: Lead, opts: { example?: boolean } = {}): Promise<string | null> {
  const id = newId();
  const rows = await query<{ id: string }>(
    `insert into leads (id, dedupe_key, source, received_at, name, email, phone, form_id, form_name, page_name, ad_name, campaign, adset, organic, fields, is_example)
     values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15::jsonb, $16)
     on conflict (dedupe_key) do nothing returning id`,
    [id, dedupeKey(lead), lead.source, lead.receivedAt, lead.name, lead.email, lead.phone, lead.formId, lead.formName, lead.pageName, lead.adName, lead.campaign, lead.adset, lead.organic, JSON.stringify(lead.fields), !!opts.example],
  );
  return rows[0]?.id ?? null;
}

export async function listLeads(filter: { status?: string; form?: string } = {}, limit = 500): Promise<StoredLead[]> {
  const where: string[] = [];
  const params: unknown[] = [];
  if (filter.status && (STATUSES as readonly string[]).includes(filter.status)) where.push(`status = $${params.push(filter.status)}`);
  if (filter.form) where.push(`form_name = $${params.push(filter.form)}`);
  const sql = `select * from leads ${where.length ? `where ${where.join(" and ")}` : ""} order by received_at desc limit ${Math.max(1, Math.floor(limit))}`;
  return (await query(sql, params)).map(toLead);
}

export async function formNames(): Promise<string[]> {
  return (await query<{ form_name: string }>(`select distinct form_name from leads where form_name <> '' order by form_name limit 100`)).map((r) => r.form_name);
}

export async function getLead(rowId: string): Promise<StoredLead | null> {
  const r = await one(`select * from leads where id = $1`, [rowId]);
  return r ? toLead(r) : null;
}

export async function updateLead(rowId: string, patch: { status?: string; note?: string }): Promise<void> {
  if (patch.status && (STATUSES as readonly string[]).includes(patch.status)) await query(`update leads set status = $2 where id = $1`, [rowId, patch.status]);
  if (patch.note !== undefined) await query(`update leads set note = $2 where id = $1`, [rowId, patch.note.slice(0, 5000)]);
}

export async function deleteLead(rowId: string): Promise<void> {
  await query(`delete from leads where id = $1`, [rowId]);
}

/** Records how one delivery went; a retry updates the same row and counts the attempt. */
export async function recordDelivery(leadId: string, kind: DeliveryKind, error: string | null): Promise<void> {
  await query(
    `insert into deliveries (id, lead_id, kind, status, error) values ($1, $2, $3, $4, $5)
     on conflict (lead_id, kind) do update set status = excluded.status, error = excluded.error, attempts = deliveries.attempts + 1, updated_at = now()`,
    [newId(), leadId, kind, error ? "failed" : "ok", (error ?? "").slice(0, 1000)],
  );
}

export async function listDeliveries(opts: { leadId?: string; failedOnly?: boolean } = {}): Promise<Delivery[]> {
  const where: string[] = [];
  const params: unknown[] = [];
  if (opts.leadId) where.push(`d.lead_id = $${params.push(opts.leadId)}`);
  if (opts.failedOnly) where.push(`d.status = 'failed'`);
  const rows = await query(
    `select d.*, l.name as lead_name, l.email as lead_email from deliveries d join leads l on l.id = d.lead_id
     ${where.length ? `where ${where.join(" and ")}` : ""} order by d.updated_at desc limit 300`,
    params,
  );
  return rows.map((r) => ({
    id: String(r.id),
    leadId: String(r.lead_id),
    leadName: String(r.lead_name || r.lead_email || ""),
    kind: r.kind as DeliveryKind,
    status: r.status === "ok" ? "ok" : "failed",
    error: String(r.error ?? ""),
    attempts: Number(r.attempts ?? 1),
    updatedAt: iso(r.updated_at),
  }));
}

export async function getDelivery(id: string): Promise<{ leadId: string; kind: DeliveryKind } | null> {
  const r = await one<{ lead_id: string; kind: DeliveryKind }>(`select lead_id, kind from deliveries where id = $1`, [id]);
  return r ? { leadId: r.lead_id, kind: r.kind } : null;
}

export async function getSettings(): Promise<Settings> {
  const r = await one(`select * from lead_settings where id = 1`);
  return {
    sheets: r?.sheets === true,
    telegram: r ? r.telegram === true : true,
    reply: r?.reply === true,
    sheetId: String(r?.sheet_id ?? ""),
    sheetHeaderFor: String(r?.sheet_header_for ?? ""),
  };
}

export async function saveSettings(s: Omit<Settings, "sheetHeaderFor">): Promise<void> {
  await query(
    `insert into lead_settings (id, sheets, telegram, reply, sheet_id) values (1, $1, $2, $3, $4)
     on conflict (id) do update set sheets = excluded.sheets, telegram = excluded.telegram, reply = excluded.reply, sheet_id = excluded.sheet_id`,
    [s.sheets, s.telegram, s.reply, s.sheetId],
  );
}

export async function markSheetHeader(sheetId: string): Promise<void> {
  await query(`update lead_settings set sheet_header_for = $1 where id = 1`, [sheetId]);
}
