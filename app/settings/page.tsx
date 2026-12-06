import { btn, btnGhost, card, input, label, Notice, pageHeading, sectionTitle } from "@/apiway-kit/design-system";
import { apiway } from "@/apiway-kit/sdk";
import { SwitchField } from "@/components/leads/SwitchField";
import { Shell } from "@/components/Shell";
import { readiness } from "@/lib/leads/deliver";
import { saveSettingsAction, sendTestLeadAction } from "@/lib/leads/actions";
import { serviceAccount } from "@/lib/leads/google";
import { getSettings } from "@/lib/leads/store";

function Toggle({ name, on, title, text, problem }: { name: string; on: boolean; title: string; text: string; problem: string | null }) {
  return (
    <div className="flex items-start justify-between gap-3 border-t border-app-rule py-3 first:border-t-0">
      <span>
        <span className="block text-[14px] font-medium text-app-foreground">{title}</span>
        <span className="block text-[13px] text-app-ink-muted">{text}</span>
        {problem ? <span className="mt-1 block text-[12px] text-app-danger-ink">{problem}</span> : null}
      </span>
      <SwitchField name={name} on={on} label={title} />
    </div>
  );
}

/** Which deliveries are on, the Sheet, and a test lead through the whole path. */
export default async function SettingsPage({ searchParams }: { searchParams: Promise<{ saved?: string }> }) {
  const { saved } = await searchParams;
  const s = await getSettings();
  const ready = readiness(s);
  const sa = serviceAccount();
  return (
    <Shell active="settings">
      <h1 className={pageHeading}>Settings</h1>
      {saved ? (
        <div className="mb-4">
          <Notice tone="ok" title="Saved" />
        </div>
      ) : null}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <form action={saveSettingsAction} className={card}>
          <h2 className={sectionTitle}>Send every lead to</h2>
          <Toggle name="sheets" on={s.sheets} title="Google Sheets" text="A new row in your Sheet for each lead. The header row is written the first time." problem={ready.sheets} />
          <Toggle name="telegram" on={s.telegram} title="Telegram" text={apiway.connected() ? "A message to you through Apiway." : "A message from your bot to your chat."} problem={ready.telegram} />
          <Toggle name="reply" on={s.reply} title="Instant email reply" text="The lead gets your reply from leads.config.ts at once. Never sent to examples or test leads." problem={ready.email} />
          <label className={label + " mt-4"} htmlFor="sheetId">Google Sheet</label>
          <input id="sheetId" name="sheetId" className={input} defaultValue={s.sheetId} placeholder="The Sheet's address or id" />
          <p className="mt-2 text-[12px] text-app-ink-muted">
            {sa ? `Share the Sheet with ${sa.client_email} as Editor.` : "Set GOOGLE_SERVICE_ACCOUNT_JSON, then share the Sheet with the service account's email as Editor."}
          </p>
          <button type="submit" className={btn + " mt-4"}>Save</button>
        </form>
        <section className={card}>
          <h2 className={sectionTitle}>Test the whole path</h2>
          <p className="mb-4 text-[13px] text-app-ink-muted">A made-up lead is stored and sent to every delivery that is on. It is marked as an example, so «Remove examples» clears it.</p>
          <form action={sendTestLeadAction}>
            <button type="submit" className={btnGhost}>Send a test lead</button>
          </form>
        </section>
      </div>
    </Shell>
  );
}
