import Link from "next/link";

import { apiway } from "@/apiway-kit/sdk";
import { btn, btnCard, btnGhost, Notice, pageHeading, tableWrap, td, th, tr } from "@/apiway-kit/design-system";
import { Shell } from "@/components/Shell";
import { allowLeadsAction } from "@/lib/leads/actions";
import { STATUSES } from "@/lib/leads/lead";
import { formNames, listLeads } from "@/lib/leads/store";
import { LeadStatusPill, SOURCE_LABEL, STATUS_LABEL, when } from "@/lib/leads/view";

const pill = (on: boolean) => "rounded-app-pill px-3 py-1.5 text-[13px] " + (on ? "bg-app-foreground text-app-bg" : "bg-white text-app-foreground shadow-app-card-soft hover:bg-app-hover");

function href(q: { status?: string; form?: string }) {
  const p = new URLSearchParams(Object.entries(q).filter(([, v]) => v) as [string, string][]);
  return p.size ? `/?${p}` : "/";
}

/** Where leads come from: Apiway Lead Transfer (one Allow) or any form posting to /webhooks/leads. */
async function LeadsSource() {
  if (!apiway.connected()) {
    return (
      <Notice tone="info" title="Send leads to /webhooks/leads">
        POST {"{ fields: { full_name, email, phone_number, … } }"} with the header Authorization: Bearer and your LEADS_WEBHOOK_SECRET. Facebook, Instagram and TikTok lead ads arrive by themselves when the app runs on Apiway: npx -y apiway deploy
      </Notice>
    );
  }
  if (await apiway.available("ads.leads")) {
    return (
      <Notice tone="ok" title="Lead ads arrive here">
        Every lead from the pages and accounts you connected in Apiway Lead Transfer comes here the moment it arrives.{" "}
        <a className="underline" href="https://apiway.ai/app/lead-transfer" target="_blank" rel="noreferrer">Connect a Facebook page or TikTok</a>
      </Notice>
    );
  }
  return (
    <Notice
      tone="warn"
      title="Allow leads"
      action={
        <form action={allowLeadsAction}>
          <button className={btnCard} type="submit">Allow leads</button>
        </form>
      }
    >
      Let Apiway Lead Transfer send this app your Facebook, Instagram and TikTok lead ads.
    </Notice>
  );
}

/** The lead inbox: newest first, filtered by status and form. */
export default async function Home({ searchParams }: { searchParams: Promise<{ status?: string; form?: string }> }) {
  const q = await searchParams;
  const [leads, forms] = await Promise.all([listLeads(q), formNames()]);
  return (
    <Shell active="home" action={<a className={btnGhost} href={`/export${href(q).slice(1)}`}>Export CSV</a>}>
      <h1 className={pageHeading}>Leads</h1>
      <div className="mb-4">
        <LeadsSource />
      </div>
      <div className="mb-3 flex flex-wrap gap-2">
        <Link className={pill(!q.status)} href={href({ form: q.form })}>All</Link>
        {STATUSES.map((s) => (
          <Link key={s} className={pill(q.status === s)} href={href({ status: s, form: q.form })}>{STATUS_LABEL[s]}</Link>
        ))}
      </div>
      {forms.length > 1 ? (
        <div className="mb-4 flex flex-wrap gap-2">
          <Link className={pill(!q.form)} href={href({ status: q.status })}>Every form</Link>
          {forms.map((f) => (
            <Link key={f} className={pill(q.form === f)} href={href({ status: q.status, form: f })}>{f}</Link>
          ))}
        </div>
      ) : null}
      {leads.length ? (
        <div className={tableWrap}>
          <table className="w-full table-fixed">
            <thead>
              <tr>
                <th className={th + " w-[34%]"}>Name</th>
                <th className={th}>Status</th>
                <th className={th + " hidden sm:table-cell"}>Form</th>
                <th className={th + " hidden md:table-cell"}>Source</th>
                <th className={th + " hidden sm:table-cell"}>Received</th>
              </tr>
            </thead>
            <tbody>
              {leads.map((l) => (
                <tr key={l.rowId} className={tr}>
                  <td className={td + " truncate"}>
                    <Link className="font-medium text-app-foreground hover:underline" href={`/leads/${l.rowId}`}>{l.name || l.email || l.phone || "No name"}</Link>
                    <span className="block truncate text-app-ink-muted">{[l.email, l.phone].filter(Boolean).join(" · ")}</span>
                  </td>
                  <td className={td}><LeadStatusPill status={l.status} /></td>
                  <td className={td + " hidden truncate sm:table-cell"}>{l.formName}</td>
                  <td className={td + " hidden truncate md:table-cell"}>{SOURCE_LABEL[l.source] ?? l.source}</td>
                  <td className={td + " hidden sm:table-cell"}>{when(l.receivedAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="rounded-app-card bg-white px-5 py-10 text-center shadow-app-card-soft">
          <p className="mb-4 text-[14px] text-app-ink-muted">No leads here yet. Send a test lead to see the whole path.</p>
          <Link className={btn} href="/settings">Open settings</Link>
        </div>
      )}
    </Shell>
  );
}
