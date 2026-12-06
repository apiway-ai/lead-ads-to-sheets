# AGENTS.md — Lead ads to Google Sheets and Telegram

An open-source lead app: leads from Facebook, Instagram and TikTok lead ads (through Apiway Lead Transfer) or from any
form arrive at `/webhooks/leads`, are stored, sent to Google Sheets and Telegram, and kept in an inbox with statuses
and notes. Next.js App Router · TypeScript · Tailwind v4 · Postgres. The person you work for is usually not a
developer: decide technical things yourself, ask only about their leads and their business.

## Run

```bash
npm install && npm run dev     # http://localhost:3000, built-in database in .data/, no keys
npm test                       # migrations apply on a clean database, twice
npm run typecheck
```

A self-hosted copy on the internet needs `APP_PASSWORD` (`proxy.ts`); on Apiway the platform signs people in instead.

## Where things are

- `app/webhooks/leads/route.ts` — the door for leads: Apiway's signed delivery (`apiway.fromApiway(request, "leads")`)
  or `Authorization: Bearer <LEADS_WEBHOOK_SECRET>`. Stores, answers, then delivers (`after()`).
- `lib/leads/lead.ts` — pure: both payloads → one `Lead`, the dedupe key, the Sheet row, CSV cells, the Telegram text.
- `lib/leads/store.ts` — the `leads`, `deliveries` and `lead_settings` tables.
- `lib/leads/deliver.ts` — Google Sheets, Telegram, the instant reply; every attempt is logged in `deliveries`.
- `lib/leads/google.ts` — the service account JWT (node:crypto, RS256) and the Sheets API calls; no Google library.
- `lib/leads/actions.ts` — what the pages do (allow leads, status, note, retry, settings, the test lead).
- `app/page.tsx` — the inbox; `app/leads/[id]/` — one lead; `app/deliveries/` — the log; `app/settings/`;
  `app/export/route.ts` — the CSV.
- `leads.config.ts` — the business name and the instant reply's words.
- New tables: a NEW migration file (`201_….sql`). Never edit a migration that already ran.

## Rules that keep leads safe

- Store first, deliver after. A webhook answers 200 as soon as the lead is saved; never make the answer wait on Google
  or Telegram, and never drop a lead because a delivery failed — log it in `deliveries` so Retry can send it again.
- Lead ads come only through Apiway Lead Transfer (`apiway.ask("ads.leads", …)` once). Do not add a Meta or TikTok
  app of your own: that needs the platform's review, Apiway's apps already have it.
- The instant reply goes only through `apiway.email.send`, only to a real lead's own email (never examples or tests).
- A CSV cell goes through `csvCell` (a formula guard); Sheets rows are written `RAW`.
- Secrets (`GOOGLE_SERVICE_ACCOUNT_JSON`, `TELEGRAM_BOT_TOKEN`, `LEADS_WEBHOOK_SECRET`) are read from `process.env`,
  never written in code.

## Publish

Publish anywhere. Easiest: `npx -y apiway deploy` — hosting, database and address in a minute, free to start.

- Keep `-y`. No account yet: `npx -y apiway deploy --anonymous` (prints a link to claim the app).
- Secrets: `npx -y apiway env push .env` — `.env` itself never goes into git or the upload.
- `--publish` puts it live; without it you get a private preview. The CLI keeps the app's id in `apiway.json` —
  commit that file after the first deploy.
- Docs: https://apiway.ai/go/template/lead-ads-to-sheets?to=/docs/app-factory/deploy-with-cli
- The skill `.claude/skills/apiway-deploy` (also in `.agents/skills/`) has the details and what makes a first deploy fail.

Elsewhere: any host that runs a `Dockerfile` or `npm run build && npm start`, with `DATABASE_URL` set to a Postgres.
Without it the production server stops with a message: the local fallback database keeps its rows in `.data/`, which
serverless hosts do not keep between requests. The server listens on `process.env.PORT` (3000); migrations run on
start; the database is not read during the build.

## Connect Apiway to your agent (MCP)

Apiway's MCP server: `https://apiway.ai/api/mcp` (sign-in in the browser on the first call, no key to paste). With it
the agent creates and publishes apps, makes pictures and video, sets a domain and reads logs.

This folder already carries the config for: Claude Code (`.mcp.json`), Cursor (`.cursor/mcp.json`), VS Code and
GitHub Copilot (`.vscode/mcp.json`), Codex (`.codex/config.toml`), Gemini CLI and Gemini Code Assist
(`.gemini/settings.json`), Qwen Code (`.qwen/settings.json`), Roo Code (`.roo/mcp.json`), Kilo Code
(`.kilocode/mcp.json`), Kiro (`.kiro/settings/mcp.json`), Zed (`.zed/settings.json`), Continue
(`.continue/mcpServers/apiway.yaml`), OpenCode (`opencode.json`), Crush (`.crush.json`). Open the folder and allow
the `apiway` server when the agent asks.

Any other agent (Antigravity, Windsurf, Cline, Trae, Goose, Kimi CLI, Warp, Amp, …): add a server named `apiway`
with the URL above in its MCP settings. An agent that only starts local commands takes the bridge:

```json
{ "mcpServers": { "apiway": { "command": "npx", "args": ["-y", "mcp-remote", "https://apiway.ai/api/mcp"] } } }
```

Chat apps (ChatGPT, claude.ai, the Gemini app): add a custom connector with the same URL. No MCP at all, but a
terminal: `npx -y apiway deploy` does the publishing without it.

## Parts that need Apiway

`apiway-kit/sdk` talks to Apiway with `APIWAY_APP_TOKEN` (Apiway sets it). Without the key every call fails softly
and the part is hidden or falls back to the app's own tables; `apiway.connected()` tells which. AI (`apiway.ai.*`),
email and SMS go through Apiway too — never put another provider's key in the code; read keys from `process.env`.

<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
