/**
 * /webhooks/leads — where every lead arrives. Two senders are accepted:
 *   - Apiway Lead Transfer (Facebook, Instagram, TikTok lead ads), signed with x-apiway-channel-secret;
 *   - any form or tool with `Authorization: Bearer <LEADS_WEBHOOK_SECRET>`.
 * The lead is stored first, the answer goes back at once, and the deliveries run after it (lib/leads/deliver.ts):
 * a slow Google or Telegram never makes the sender retry, and a failed delivery never loses the lead.
 */
import { timingSafeEqual } from "node:crypto";
import { after, NextResponse } from "next/server";

import { apiway } from "@/apiway-kit/sdk";
import { deliverLead } from "@/lib/leads/deliver";
import { normalizeLead } from "@/lib/leads/lead";
import { saveLead } from "@/lib/leads/store";

export const dynamic = "force-dynamic";

function bearerOk(request: Request): boolean {
  const secret = process.env.LEADS_WEBHOOK_SECRET;
  const given = (request.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (!secret || !given) return false;
  const a = Buffer.from(secret);
  const b = Buffer.from(given);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function POST(request: Request) {
  const signed = request.headers.has("x-apiway-channel-secret");
  if (signed ? !apiway.fromApiway(request, "leads") : !bearerOk(request)) {
    return NextResponse.json({ error: "Not allowed." }, { status: 401 });
  }
  const lead = normalizeLead(await request.json().catch(() => null));
  if (!lead) return NextResponse.json({ error: "No lead: send { fields: { … } }." }, { status: 400 });
  const rowId = await saveLead(lead);
  if (!rowId) return NextResponse.json({ ok: true, duplicate: true });
  after(() => deliverLead(rowId));
  return NextResponse.json({ ok: true, id: rowId });
}
