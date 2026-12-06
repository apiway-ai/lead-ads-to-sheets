import Link from "next/link";

import { btnGhost, pageHeading, StatusPill, tableWrap, td, th, tr } from "@/apiway-kit/design-system";
import { Shell } from "@/components/Shell";
import { retryDeliveryAction } from "@/lib/leads/actions";
import { listDeliveries } from "@/lib/leads/store";
import { when } from "@/lib/leads/view";

const KIND = { sheets: "Google Sheets", telegram: "Telegram", email: "Email reply" } as const;

/** Where every lead was sent, newest first. A failed one keeps Google's or Telegram's reason and a Retry. */
export default async function Deliveries({ searchParams }: { searchParams: Promise<{ failed?: string }> }) {
  const { failed } = await searchParams;
  const rows = await listDeliveries({ failedOnly: failed === "1" });
  return (
    <Shell active="deliveries" action={<Link className={btnGhost} href={failed === "1" ? "/deliveries" : "/deliveries?failed=1"}>{failed === "1" ? "Show all" : "Only failed"}</Link>}>
      <h1 className={pageHeading}>Deliveries</h1>
      {rows.length ? (
        <div className={tableWrap}>
          <table className="w-full table-fixed">
            <thead>
              <tr>
                <th className={th + " w-[26%]"}>Lead</th>
                <th className={th}>Where</th>
                <th className={th}>Result</th>
                <th className={th + " hidden w-[30%] md:table-cell"}>Reason</th>
                <th className={th + " hidden sm:table-cell"}>When</th>
                <th className={th + " w-24"} />
              </tr>
            </thead>
            <tbody>
              {rows.map((d) => (
                <tr key={d.id} className={tr}>
                  <td className={td + " truncate"}>
                    <Link className="font-medium text-app-foreground hover:underline" href={`/leads/${d.leadId}`}>{d.leadName || "No name"}</Link>
                  </td>
                  <td className={td}>{KIND[d.kind]}</td>
                  <td className={td}>
                    <StatusPill tone={d.status === "ok" ? "ok" : "danger"}>{d.status === "ok" ? "Sent" : `Failed${d.attempts > 1 ? ` ×${d.attempts}` : ""}`}</StatusPill>
                  </td>
                  <td className={td + " hidden md:table-cell [overflow-wrap:anywhere]"}>{d.error}</td>
                  <td className={td + " hidden sm:table-cell"}>{when(d.updatedAt)}</td>
                  <td className={td}>
                    {d.status === "failed" ? (
                      <form action={retryDeliveryAction}>
                        <input type="hidden" name="id" value={d.id} />
                        <button type="submit" className={btnGhost}>Retry</button>
                      </form>
                    ) : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="rounded-app-card bg-white px-5 py-10 text-center shadow-app-card-soft">
          <p className="text-[14px] text-app-ink-muted">{failed === "1" ? "Nothing failed." : "Nothing sent yet. Switch on Google Sheets or Telegram in Settings."}</p>
        </div>
      )}
    </Shell>
  );
}
