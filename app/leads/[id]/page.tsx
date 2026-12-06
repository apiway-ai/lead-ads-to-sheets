import { notFound } from "next/navigation";

import { btn, btnGhost, card, label, pageHeading, sectionTitle, StatusPill, textarea } from "@/apiway-kit/design-system";
import { DeleteLead } from "@/components/leads/DeleteLead";
import { Shell } from "@/components/Shell";
import { retryDeliveryAction, updateLeadAction } from "@/lib/leads/actions";
import { STATUSES } from "@/lib/leads/lead";
import { getLead, listDeliveries } from "@/lib/leads/store";
import { SOURCE_LABEL, STATUS_LABEL, when } from "@/lib/leads/view";

const KIND = { sheets: "Google Sheets", telegram: "Telegram", email: "Email reply" } as const;

/** One lead: everything the person filled in, the ad it came from, its status, a note and where it was sent. */
export default async function LeadPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const lead = await getLead(id);
  if (!lead) notFound();
  const deliveries = await listDeliveries({ leadId: id });
  const about = [
    ["Received", when(lead.receivedAt)],
    ["Source", (SOURCE_LABEL[lead.source] ?? lead.source) + (lead.organic ? " (organic)" : "")],
    ["Form", lead.formName],
    ["Page", lead.pageName],
    ["Campaign", lead.campaign],
    ["Ad set", lead.adset],
    ["Ad", lead.adName],
  ].filter(([, v]) => v);
  return (
    <Shell active="home" back={{ href: "/", label: "Leads" }}>
      <h1 className={pageHeading}>{lead.name || lead.email || lead.phone || "No name"}</h1>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <section className={card}>
          <h2 className={sectionTitle}>What they filled in</h2>
          <dl className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-x-4 gap-y-2 text-[13px]">
            {Object.entries(lead.fields).map(([k, v]) => (
              <div key={k} className="contents">
                <dt className="truncate text-app-ink-muted">{k}</dt>
                <dd className="whitespace-pre-wrap text-app-foreground [overflow-wrap:anywhere]">{v}</dd>
              </div>
            ))}
          </dl>
          <h2 className={sectionTitle}>Where it came from</h2>
          <dl className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-x-4 gap-y-2 text-[13px]">
            {about.map(([k, v]) => (
              <div key={k} className="contents">
                <dt className="text-app-ink-muted">{k}</dt>
                <dd className="text-app-foreground [overflow-wrap:anywhere]">{v}</dd>
              </div>
            ))}
          </dl>
        </section>
        <section className={card}>
          <h2 className={sectionTitle}>Status</h2>
          <div className="flex flex-wrap gap-2">
            {STATUSES.map((s) => (
              <form key={s} action={updateLeadAction}>
                <input type="hidden" name="id" value={lead.rowId} />
                <input type="hidden" name="status" value={s} />
                <button type="submit" className={lead.status === s ? btn : btnGhost} aria-pressed={lead.status === s}>{STATUS_LABEL[s]}</button>
              </form>
            ))}
          </div>
          <form action={updateLeadAction} className="mt-5">
            <input type="hidden" name="id" value={lead.rowId} />
            <label className={label} htmlFor="note">Note</label>
            <textarea id="note" name="note" className={textarea + " min-h-[120px]"} defaultValue={lead.note} placeholder="Called, will decide on Friday" />
            <button type="submit" className={btnGhost + " mt-2"}>Save note</button>
          </form>
          <h2 className={sectionTitle}>Deliveries</h2>
          {deliveries.length ? (
            <ul className="space-y-2 text-[13px]">
              {deliveries.map((d) => (
                <li key={d.id} className="flex flex-wrap items-center gap-2">
                  <StatusPill tone={d.status === "ok" ? "ok" : "danger"} size="compact">{d.status === "ok" ? "Sent" : "Failed"}</StatusPill>
                  <span className="text-app-foreground">{KIND[d.kind]}</span>
                  {d.error ? <span className="basis-full text-app-ink-muted [overflow-wrap:anywhere]">{d.error}</span> : null}
                  {d.status === "failed" ? (
                    <form action={retryDeliveryAction}>
                      <input type="hidden" name="id" value={d.id} />
                      <button type="submit" className={btnGhost}>Retry</button>
                    </form>
                  ) : null}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-[13px] text-app-ink-muted">Not sent anywhere. Switch on Google Sheets or Telegram in Settings.</p>
          )}
          <div className="mt-6">
            <DeleteLead id={lead.rowId} name={lead.name || lead.email || "this lead"} />
          </div>
        </section>
      </div>
    </Shell>
  );
}
