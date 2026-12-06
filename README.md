# Send Facebook, Instagram and TikTok lead ads to Google Sheets and Telegram

A self-hosted lead app: every lead from a lead form ad (or from any form on your site) is stored, added as a row to
your Google Sheet and sent to you in Telegram the moment it arrives. A small inbox keeps each lead with a status
(new, contacted, won, lost), a note and a CSV export. Change it in plain words with your AI agent.

**Run it:**

```bash
npm install && npm run dev
```

Open http://localhost:3000. No account, no keys, no database to set up — the built-in database lives in `.data/`.
Two example leads show how it looks. With Docker and Postgres instead: `docker compose up`.

**Put it online:**

```bash
npx -y apiway deploy
```

Publish anywhere. Easiest: the command above — hosting, a database and an address in a minute, free to start. On
Apiway, Facebook, Instagram and TikTok lead ads come in through Apiway Lead Transfer: Apiway's Meta and TikTok apps
are already approved, so you connect your page and skip the platform review. No account yet:
`npx -y apiway deploy --anonymous`.

## What is inside

- **Leads** — newest first, filters by status and by form, `Export CSV`.
- **A lead** — everything the person filled in, the page, campaign, ad set and ad it came from, the status buttons,
  a note, and where the lead was sent.
- **Deliveries** — every row sent to Google Sheets and every Telegram message, with the reason when one failed and a
  `Retry` button.
- **Settings** — switch Google Sheets, Telegram and the instant email reply on or off, paste the Sheet, and
  `Send a test lead` to run the whole path with a made-up lead.

A lead is stored first and sent after, so a slow or failing Google or Telegram never loses it. The same lead is kept
once: by its id at the source, or by email and phone on the same day.

## How leads arrive

**1. Lead ads, on Apiway.** Connect your Facebook page or TikTok account in Apiway Lead Transfer, then press
`Allow leads` on the app's home screen (once). Every lead is posted to `/webhooks/leads`, signed by Apiway:

```json
{
  "event": "lead",
  "lead": {
    "id": "1234567890",
    "source": "meta",
    "receivedAt": "2026-12-06T10:00:00.000Z",
    "fields": { "full_name": "Anna Lee", "email": "anna@example.com", "phone_number": "+15550100101" },
    "form": { "id": "987", "name": "Free consultation" },
    "page": { "id": "555", "name": "Bright Studio" },
    "ad": { "id": "111", "name": "Spring offer — video", "campaign": "Spring offer", "adset": "Lookalike 1%" },
    "organic": false
  }
}
```

**2. Any form or tool, anywhere.** Set `LEADS_WEBHOOK_SECRET` and post the fields:

```bash
curl -X POST http://localhost:3000/webhooks/leads \
  -H "Authorization: Bearer $LEADS_WEBHOOK_SECRET" \
  -H "Content-Type: application/json" \
  -d '{"fields":{"full_name":"Anna Lee","email":"anna@example.com","phone_number":"+15550100101"},"form":"Contact page","source":"website"}'
```

`fields` is required; `source`, `form` (a name or `{ id, name }`) and `id` (to keep the same lead once) are optional.
The name is read from `full_name`, `name`, or `first_name` + `last_name`; the phone from `phone_number` or `phone`.

## Google Sheets

1. In Google Cloud, create a service account, turn on the Google Sheets API and download the account's JSON key.
2. Put the whole JSON in `GOOGLE_SERVICE_ACCOUNT_JSON` (on Apiway: `npx -y apiway env push .env`).
3. Share your Sheet with the service account's email as Editor and paste the Sheet's address in Settings.

Columns: received at, name, email, phone, form, campaign, source, other fields. The header row is written the first
time, into an empty Sheet. Cells are stored as text, never run as formulas.

## Telegram

On Apiway the message comes to you through Apiway, nothing to set up. Self-hosted: create a bot with @BotFather, add
it to your chat and set `TELEGRAM_BOT_TOKEN` and `TELEGRAM_CHAT_ID`.

## Instant email reply

On Apiway the lead can get your reply by email the moment it arrives, from your own sending address. The words are in
`leads.config.ts`; switch it on in Settings. Examples and test leads never get it.

## Make it yours

Tell your agent what else you want — a status for "meeting booked", a lead owner, a reply in the lead's language, a
second Sheet per form. `AGENTS.md` says where everything is.

Before a self-hosted copy is reachable from the internet, set `APP_PASSWORD` (and `APP_USER`, default `admin`):
without it anyone who knows the address can see your leads. `/webhooks/leads` stays open on purpose and checks its
own secret.

## Your agent and Apiway

The folder carries the Apiway MCP config for Claude Code, Cursor, VS Code / Copilot, Codex, Gemini CLI, Qwen Code,
Roo Code, Kilo Code, Kiro, Zed, Continue, OpenCode and Crush — open it and allow `apiway`. Any other agent: see
`AGENTS.md` → «Connect Apiway to your agent».

## Hosting on Apiway

Hosting, a Postgres database, an address and your own domain in one command, free to start:
https://apiway.ai/go/template/lead-ads-to-sheets

## Self-hosting

- Set `DATABASE_URL` to your Postgres (required in production); migrations run by themselves on start.
- The server listens on `PORT` (3000). `Dockerfile` and `docker-compose.yml` included.
- AI, email and SMS features run through Apiway; without it they stay quietly off and the rest works the same.

License: MIT.
