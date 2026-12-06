/**
 * /export — the leads as a CSV file, with the same filters as the inbox (?status=…&form=…). Behind the app's sign-in
 * like every page. A cell that a spreadsheet would run as a formula is written as text (lib/leads/lead.ts → csvCell).
 */
import { listLeads } from "@/lib/leads/store";
import { toCsv } from "@/lib/leads/lead";
import { requireViewer } from "@/lib/viewer";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  await requireViewer();
  const q = new URL(request.url).searchParams;
  const leads = await listLeads({ status: q.get("status") ?? undefined, form: q.get("form") ?? undefined }, 100_000);
  const extra = [...new Set(leads.flatMap((l) => Object.keys(l.fields)))];
  const rows: unknown[][] = [["Received at", "Name", "Email", "Phone", "Status", "Note", "Form", "Campaign", "Ad", "Source", ...extra]];
  for (const l of leads) rows.push([l.receivedAt, l.name, l.email, l.phone, l.status, l.note, l.formName, l.campaign, l.adName, l.source, ...extra.map((k) => l.fields[k] ?? "")]);
  return new Response("﻿" + toCsv(rows), {
    headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": 'attachment; filename="leads.csv"' },
  });
}
