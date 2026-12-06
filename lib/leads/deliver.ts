/**
 * What happens to a stored lead: a row in Google Sheets, a message in Telegram, an instant email reply — each only
 * when it is switched on in Settings and set up. Every attempt is written to `deliveries`; a failure never removes
 * the lead and can be retried from the Deliveries screen.
 */
import { apiway } from "@/apiway-kit/sdk";
import { leadsConfig } from "@/leads.config";
import { publishedUrl } from "@/lib/app-url";

import { appendRows, serviceAccount, sheetIsEmpty } from "./google";
import { fillTemplate, leadMessage, SHEET_HEADER, sheetRow } from "./lead";
import { getLead, getSettings, markSheetHeader, recordDelivery, type DeliveryKind, type Settings, type StoredLead } from "./store";

/** Whether each delivery can run here, and the one line that says why not. */
export function readiness(s: Settings): Record<DeliveryKind, string | null> {
  const telegramSelf = process.env.TELEGRAM_BOT_TOKEN && process.env.TELEGRAM_CHAT_ID;
  return {
    sheets: !serviceAccount() ? "Set GOOGLE_SERVICE_ACCOUNT_JSON (a Google service account key)." : !s.sheetId ? "Paste the Sheet id or its address." : null,
    telegram: apiway.connected() || telegramSelf ? null : "Set TELEGRAM_BOT_TOKEN and TELEGRAM_CHAT_ID, or run the app on Apiway.",
    email: apiway.connected() ? null : "The instant reply works when the app runs on Apiway.",
  };
}

async function toSheet(lead: StoredLead, s: Settings): Promise<void> {
  const sa = serviceAccount();
  if (!sa || !s.sheetId) throw new Error("Google Sheets is not set up.");
  const rows = [sheetRow(lead)];
  if (s.sheetHeaderFor !== s.sheetId) {
    if (await sheetIsEmpty(sa, s.sheetId)) rows.unshift(SHEET_HEADER);
    await markSheetHeader(s.sheetId);
  }
  await appendRows(sa, s.sheetId, rows);
}

async function toTelegram(lead: StoredLead): Promise<void> {
  const { title, text } = leadMessage(lead);
  const base = publishedUrl();
  const url = base ? `${base}/leads/${lead.rowId}` : undefined;
  if (apiway.connected()) {
    const r = await apiway.notify({ title, text, url });
    if (!r.delivered) throw new Error(r.reason || "Apiway could not deliver the message.");
    return;
  }
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chat = process.env.TELEGRAM_CHAT_ID;
  if (!token || !chat) throw new Error("Telegram is not set up.");
  const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ chat_id: chat, text: [title, text, url].filter(Boolean).join("\n\n"), disable_web_page_preview: true }),
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) {
    const j = (await res.json().catch(() => null)) as { description?: string } | null;
    throw new Error(`Telegram: ${j?.description || res.status}`);
  }
}

async function toEmail(lead: StoredLead): Promise<void> {
  if (!lead.email) throw new Error("The lead left no email.");
  await apiway.email.send({ to: lead.email, subject: fillTemplate(leadsConfig.reply.subject, lead), text: fillTemplate(leadsConfig.reply.text, lead), fromName: leadsConfig.brand });
}

async function run(lead: StoredLead, kind: DeliveryKind, s: Settings): Promise<void> {
  try {
    if (kind === "sheets") await toSheet(lead, s);
    else if (kind === "telegram") await toTelegram(lead);
    else await toEmail(lead);
    await recordDelivery(lead.rowId, kind, null);
  } catch (e) {
    await recordDelivery(lead.rowId, kind, e instanceof Error ? e.message : String(e));
  }
}

/** Every delivery that is on and set up. Never throws. */
export async function deliverLead(rowId: string): Promise<void> {
  const [lead, s] = await Promise.all([getLead(rowId), getSettings()]);
  if (!lead) return;
  const ready = readiness(s);
  const kinds: DeliveryKind[] = [];
  if (s.sheets && !ready.sheets) kinds.push("sheets");
  if (s.telegram && !ready.telegram) kinds.push("telegram");
  // The reply goes to the person who filled in the form — never to an example or a test lead.
  if (s.reply && !ready.email && lead.email && !lead.isExample) kinds.push("email");
  for (const kind of kinds) await run(lead, kind, s);
}

/** One delivery again (the Retry button). */
export async function retryDelivery(rowId: string, kind: DeliveryKind): Promise<void> {
  const [lead, s] = await Promise.all([getLead(rowId), getSettings()]);
  if (lead) await run(lead, kind, s);
}
