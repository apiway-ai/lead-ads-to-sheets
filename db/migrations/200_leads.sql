-- Leads from lead ads and forms, where each one was sent, and the app's switches. Only adds; safe to re-run.
create table if not exists leads (
  id text primary key,
  dedupe_key text unique,                -- source + lead id, or email + phone + day: the same lead is kept once
  source text not null default '',       -- meta | tiktok | webhook | test | …
  received_at timestamptz not null default now(),
  name text not null default '',
  email text not null default '',
  phone text not null default '',
  form_id text,
  form_name text not null default '',
  page_name text not null default '',
  ad_name text not null default '',
  campaign text not null default '',
  adset text not null default '',
  organic boolean not null default false,
  fields jsonb not null default '{}'::jsonb,   -- everything the person filled in
  status text not null default 'new',          -- new | contacted | won | lost
  note text not null default '',
  is_example boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists leads_received_idx on leads (received_at desc);

create table if not exists deliveries (
  id text primary key,
  lead_id text not null references leads (id) on delete cascade,
  kind text not null,                    -- sheets | telegram | email
  status text not null,                  -- ok | failed
  error text not null default '',
  attempts int not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (lead_id, kind)
);
create index if not exists deliveries_updated_idx on deliveries (updated_at desc);

create table if not exists lead_settings (
  id int primary key default 1 check (id = 1),
  sheets boolean not null default false,
  telegram boolean not null default true,
  reply boolean not null default false,
  sheet_id text not null default '',
  sheet_header_for text not null default ''   -- the sheet that already has the header row
);
insert into lead_settings (id) values (1) on conflict (id) do nothing;

-- Two example leads so the screens are not empty. «Remove examples» deletes them.
insert into leads (id, dedupe_key, source, received_at, name, email, phone, form_name, page_name, ad_name, campaign, fields, status, is_example) values
  ('example-1', 'example:1', 'meta', now() - interval '2 hours', 'Anna Lee', 'anna@example.com', '+15550100101', 'Free consultation', 'Bright Studio', 'Spring offer — video', 'Spring offer',
   '{"full_name":"Anna Lee","email":"anna@example.com","phone_number":"+15550100101","when_to_call":"after 5 pm"}', 'new', true),
  ('example-2', 'example:2', 'tiktok', now() - interval '1 day', 'Marco Rossi', 'marco@example.com', '+15550100102', 'Price list', '', 'Price list — carousel', 'Retargeting',
   '{"first_name":"Marco","last_name":"Rossi","email":"marco@example.com","phone_number":"+15550100102","budget":"$1,000–2,000"}', 'contacted', true)
on conflict (id) do nothing;
