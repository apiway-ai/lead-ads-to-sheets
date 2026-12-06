"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { apiway } from "@/apiway-kit/sdk";
import { requireViewer } from "@/lib/viewer";

import { deliverLead, retryDelivery } from "./deliver";
import { newId, normalizeLead, sheetIdFrom } from "./lead";
import { deleteLead, getDelivery, saveLead, saveSettings, updateLead } from "./store";

const s = (f: FormData, k: string) => String(f.get(k) ?? "");

/** Asks the owner once to let Apiway Lead Transfer send this app their lead ads. */
export async function allowLeadsAction(): Promise<void> {
  await requireViewer();
  await apiway.ask("ads.leads", "to receive your lead ads");
  revalidatePath("/");
}

export async function updateLeadAction(form: FormData): Promise<void> {
  await requireViewer();
  const id = s(form, "id");
  await updateLead(id, { status: form.has("status") ? s(form, "status") : undefined, note: form.has("note") ? s(form, "note") : undefined });
  revalidatePath(`/leads/${id}`);
  revalidatePath("/");
}

export async function deleteLeadAction(form: FormData): Promise<void> {
  await requireViewer();
  await deleteLead(s(form, "id"));
  revalidatePath("/");
  redirect("/");
}

export async function retryDeliveryAction(form: FormData): Promise<void> {
  await requireViewer();
  const d = await getDelivery(s(form, "id"));
  if (d) await retryDelivery(d.leadId, d.kind);
  revalidatePath("/deliveries");
  revalidatePath(`/leads/${d?.leadId ?? ""}`);
}

export async function saveSettingsAction(form: FormData): Promise<void> {
  await requireViewer();
  await saveSettings({ sheets: form.get("sheets") === "on", telegram: form.get("telegram") === "on", reply: form.get("reply") === "on", sheetId: sheetIdFrom(s(form, "sheetId")) });
  revalidatePath("/settings");
  redirect("/settings?saved=1");
}

/** A made-up lead through the whole pipeline: stored (as an example), then sent to every delivery that is on. */
export async function sendTestLeadAction(): Promise<void> {
  await requireViewer();
  const lead = normalizeLead({
    id: `test-${newId()}`,
    source: "test",
    form: { id: "test", name: "Test form" },
    fields: { full_name: "Test Lead", email: "test.lead@example.com", phone_number: "+15550100199", message: "This is a test lead from Settings." },
  });
  const rowId = lead ? await saveLead(lead, { example: true }) : null;
  if (rowId) await deliverLead(rowId);
  revalidatePath("/");
  redirect(rowId ? `/leads/${rowId}` : "/settings");
}
