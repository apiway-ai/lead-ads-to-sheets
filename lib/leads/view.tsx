import { StatusPill, type StatusTone } from "@/apiway-kit/design-system";

import type { LeadStatus } from "./lead";

const TONE: Record<LeadStatus, StatusTone> = { new: "info", contacted: "scheduled", won: "ok", lost: "neutral" };
export const STATUS_LABEL: Record<LeadStatus, string> = { new: "New", contacted: "Contacted", won: "Won", lost: "Lost" };
export const SOURCE_LABEL: Record<string, string> = { meta: "Facebook / Instagram", tiktok: "TikTok", webhook: "Webhook", test: "Test", apiway: "Apiway" };

export const when = (iso: string) => (iso ? new Date(iso).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZone: "UTC" }) + " UTC" : "");

export function LeadStatusPill({ status }: { status: LeadStatus }) {
  return <StatusPill tone={TONE[status]}>{STATUS_LABEL[status]}</StatusPill>;
}
