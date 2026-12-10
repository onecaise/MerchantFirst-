-- Product Spec v2: free Fee Check + processing quotes; paid POS Quote (one time) and Monitor (by volume).
-- Replaces v1 tiers and estimated "savings options" with real partner quotes.
-- Money in integer cents, rates in basis points.

-- ───────────────────────── Retire v1 pieces ─────────────────────────
alter table profiles drop column if exists tier;
drop type if exists tier;

alter table leads drop column if exists savings_option_id;
drop table if exists savings_options;
drop type if exists option_kind;

-- Partner pricing is no longer used to compute savings; keep it optional as rate guidance for Fee Check ranges.
alter table partners alter column pricing drop not null;
alter table partners alter column pricing_model drop not null;
alter table partners add column if not exists contact_email text;

-- ───────────────────────── Enums ─────────────────────────
create type request_status as enum ('open', 'closed', 'connected', 'expired', 'cancelled');
create type partner_request_status as enum ('sent', 'viewed', 'quoted', 'declined', 'expired');
create type hardware_kind as enum ('terminal', 'register', 'printer', 'scanner', 'cash_drawer', 'kitchen_display', 'bundle');
create type monitor_level as enum ('s', 'm', 'l');          -- <$25k, $25k–$100k, >$100k monthly card volume
create type billing_period as enum ('monthly', 'yearly');
create type subscription_status as enum ('active', 'grace', 'cancelled', 'expired');
create type subscription_source as enum ('purchase', 'switch_promo');  -- switch_promo = free 12 months after switching to Tap Swipe
create type alert_kind as enum ('new_fee', 'rate_increase', 'effective_rate', 'junk_fee_returned', 'contract_date', 'equipment');

-- ───────────────────────── Partners: who can quote what ─────────────────────────
create table partner_coverage (
  partner_id uuid primary key references partners on delete cascade,
  industries text[] not null default '{}',        -- empty = all
  min_monthly_volume_cents bigint,
  max_monthly_volume_cents bigint,
  channels text[] not null default '{}',          -- in_person, online, phone, invoice; empty = all
  equipment text[] not null default '{}',         -- works with this equipment without new hardware
  states text[] not null default '{}',            -- empty = all US states
  updated_at timestamptz not null default now()
);

-- Partner portal users
create table partner_members (
  user_id uuid references auth.users on delete cascade,
  partner_id uuid references partners on delete cascade,
  role text not null default 'quoter' check (role in ('quoter', 'admin')),
  primary key (user_id, partner_id)
);

create or replace function is_partner_member(p uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from partner_members where user_id = auth.uid() and partner_id = p);
$$;

-- ───────────────────────── Quote requests ─────────────────────────
create table quote_requests (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references profiles on delete cascade,
  business_id uuid not null references businesses on delete cascade,
  analysis_id uuid references analyses on delete set null,
  status request_status not null default 'open',
  -- Anonymous summary shared with partners: NO business name, owner, address or account numbers.
  summary jsonb not null,
  consent_at timestamptz not null,
  expires_at timestamptz not null,                 -- 3 business days after creation
  created_at timestamptz not null default now()
);
create index on quote_requests (owner_id);
create index on quote_requests (status) where status = 'open';

-- Which partners each request went to
create table quote_request_partners (
  request_id uuid references quote_requests on delete cascade,
  partner_id uuid references partners on delete cascade,
  status partner_request_status not null default 'sent',
  sent_at timestamptz not null default now(),
  viewed_at timestamptz,
  primary key (request_id, partner_id)
);
create index on quote_request_partners (partner_id, status);

-- Submitted quotes, in the standard format
create table quotes (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references quote_requests on delete cascade,
  partner_id uuid not null references partners on delete cascade,
  pricing_model pricing_model not null,
  pricing jsonb not null,                          -- matches engine PartnerPricing
  monthly_fees_cents bigint not null default 0,
  setup_fee_cents bigint not null default 0,
  equipment jsonb not null default '[]',
  equipment_cost_cents bigint not null default 0,
  contract_months integer not null default 0,     -- 0 = month to month
  early_termination_fee_cents bigint not null default 0,
  funding_speed text,                              -- e.g. 'next_day', 'two_day'
  rate_guarantee_until date,
  notes text,
  submitted_at timestamptz not null default now(),
  -- Written by the engine (service role) when the quote arrives
  projected_monthly_cost_cents bigint,
  monthly_savings_low_cents bigint,
  monthly_savings_high_cents bigint,
  net_12mo_savings_cents bigint,
  rank integer,
  assumptions jsonb not null default '[]',
  computed_at timestamptz,
  unique (request_id, partner_id)
);
create index on quotes (request_id);

-- Merchant chose a quote; only now does the partner see contact details
create table connections (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references quote_requests on delete cascade,
  quote_id uuid not null references quotes on delete cascade,
  partner_id uuid not null references partners,
  owner_id uuid not null references profiles on delete cascade,
  contact jsonb not null,                          -- name, phone, email the merchant chose to share
  status lead_status not null default 'sent',
  created_at timestamptz not null default now(),
  unique (request_id)
);

-- Old leads table is superseded by connections
drop table if exists leads;

-- Partner-facing view: requests sent to my partner, anonymous summary only
create view partner_requests as
  select r.id, r.summary, r.status, r.expires_at, r.created_at, qp.partner_id, qp.status as partner_status
  from quote_requests r join quote_request_partners qp on qp.request_id = r.id
  where is_partner_member(qp.partner_id);

-- ───────────────────────── POS Quote ─────────────────────────
create table pos_systems (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  vendor text,
  processor_locked_partner_id uuid references partners,  -- null = works with any processor
  monthly_software_cents bigint,
  updated_at timestamptz not null default now()
);

create table hardware_items (
  id uuid primary key default gen_random_uuid(),
  pos_system_id uuid references pos_systems on delete cascade,
  name text not null,
  kind hardware_kind not null,
  includes text[] not null default '{}',
  upfront_cents bigint,
  lease_monthly_cents bigint,
  monthly_cents bigint not null default 0,
  features text[] not null default '{}',
  integrations text[] not null default '{}',
  offline_mode boolean not null default false,
  tap_swipe_sells boolean not null default false,
  price_confirmed boolean not null default false,  -- false = show as an estimate/range
  updated_at timestamptz not null default now()
);
create index on hardware_items (pos_system_id);

create table installers (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  zip_codes text[] not null default '{}',
  pos_system_ids uuid[] not null default '{}',
  contact jsonb not null default '{}',
  active boolean not null default true
);

create table pos_quote_purchases (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references profiles on delete cascade,
  product_id text not null default 'pos_quote',
  store_transaction_id text unique,
  platform text not null default 'ios',
  purchased_at timestamptz not null default now()
);

create table pos_quote_sessions (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references profiles on delete cascade,
  business_id uuid references businesses on delete set null,
  purchase_id uuid not null references pos_quote_purchases,
  goal text not null check (goal in ('first_setup', 'upgrade')),
  answers jsonb not null default '{}',
  results jsonb,                                   -- 5 ranked hardware options with 3-year totals
  created_at timestamptz not null default now()
);

-- ───────────────────────── Monitor ─────────────────────────
create table monitor_subscriptions (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references profiles on delete cascade,
  business_id uuid references businesses on delete set null,
  product_id text,                                 -- null for switch_promo
  level monitor_level not null,
  period billing_period not null default 'monthly',
  status subscription_status not null default 'active',
  source subscription_source not null default 'purchase',
  current_period_end timestamptz,
  created_at timestamptz not null default now()
);
create index on monitor_subscriptions (owner_id, status);

create table alerts (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references profiles on delete cascade,
  business_id uuid not null references businesses on delete cascade,
  document_id uuid references documents on delete set null,
  kind alert_kind not null,
  details jsonb not null default '{}',
  created_at timestamptz not null default now(),
  read_at timestamptz
);
create index on alerts (owner_id, read_at);

-- Is this merchant a Monitor subscriber right now?
create or replace function has_monitor(u uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from monitor_subscriptions
                 where owner_id = u and status in ('active', 'grace')
                   and (current_period_end is null or current_period_end > now()));
$$;

-- ───────────────────────── Row-level security ─────────────────────────
alter table partner_coverage enable row level security;
alter table partner_members enable row level security;
alter table quote_requests enable row level security;
alter table quote_request_partners enable row level security;
alter table quotes enable row level security;
alter table connections enable row level security;
alter table pos_systems enable row level security;
alter table hardware_items enable row level security;
alter table installers enable row level security;
alter table pos_quote_purchases enable row level security;
alter table pos_quote_sessions enable row level security;
alter table monitor_subscriptions enable row level security;
alter table alerts enable row level security;

-- Coverage and membership: admins manage; members read their own
create policy "admin coverage" on partner_coverage for all using (is_admin()) with check (is_admin());
create policy "members read coverage" on partner_coverage for select using (is_partner_member(partner_id));
create policy "admin members" on partner_members for all using (is_admin()) with check (is_admin());
create policy "read own membership" on partner_members for select using (user_id = auth.uid());

-- Quote requests: the merchant creates and reads their own. Partners read via partner_requests view only.
create policy "own requests read" on quote_requests for select using (owner_id = auth.uid() or is_admin());
create policy "own requests insert" on quote_requests for insert with check (owner_id = auth.uid() and consent_at is not null);
create policy "own requests cancel" on quote_requests for update using (owner_id = auth.uid()) with check (owner_id = auth.uid());

create policy "fan-out read" on quote_request_partners for select using (
  is_admin() or is_partner_member(partner_id)
  or exists (select 1 from quote_requests r where r.id = request_id and r.owner_id = auth.uid()));
create policy "partner marks viewed or declined" on quote_request_partners for update
  using (is_partner_member(partner_id)) with check (is_partner_member(partner_id));

-- Quotes: a partner writes and reads only its own; the requesting merchant reads all quotes on their request.
-- Partners can't read quote_requests directly, so the open/expiry check runs as definer.
create or replace function can_quote(req uuid, p uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select is_partner_member(p) and exists (
    select 1 from quote_request_partners qp join quote_requests r on r.id = qp.request_id
    where qp.request_id = req and qp.partner_id = p and r.status = 'open' and r.expires_at > now());
$$;
create policy "partner writes own quote" on quotes for insert with check (can_quote(request_id, partner_id));
create policy "partner reads own quote" on quotes for select using (is_partner_member(partner_id));
create policy "merchant reads quotes" on quotes for select using (
  exists (select 1 from quote_requests r where r.id = request_id and r.owner_id = auth.uid()));
create policy "admin quotes" on quotes for all using (is_admin()) with check (is_admin());

-- Connections: the merchant creates one; the chosen partner can read it (contact details) after that
create policy "merchant connects" on connections for insert with check (owner_id = auth.uid());
create policy "merchant reads connection" on connections for select using (owner_id = auth.uid() or is_admin());
create policy "partner reads its connection" on connections for select using (is_partner_member(partner_id));
create policy "partner updates status" on connections for update using (is_partner_member(partner_id)) with check (is_partner_member(partner_id));

-- POS catalog: anyone signed in reads; admins write
create policy "read pos systems" on pos_systems for select to authenticated using (true);
create policy "admin pos systems" on pos_systems for all using (is_admin()) with check (is_admin());
create policy "read hardware" on hardware_items for select to authenticated using (true);
create policy "admin hardware" on hardware_items for all using (is_admin()) with check (is_admin());
create policy "read installers" on installers for select to authenticated using (active);
create policy "admin installers" on installers for all using (is_admin()) with check (is_admin());

-- Purchases and subscriptions: written only by the RevenueCat webhook (service role); merchants read their own
create policy "own purchases" on pos_quote_purchases for select using (owner_id = auth.uid() or is_admin());
create policy "own subscriptions" on monitor_subscriptions for select using (owner_id = auth.uid() or is_admin());

-- POS Quote sessions: only with a purchase the merchant owns
create policy "own pos sessions read" on pos_quote_sessions for select using (owner_id = auth.uid() or is_admin());
create policy "own pos sessions insert" on pos_quote_sessions for insert with check (
  owner_id = auth.uid()
  and exists (select 1 from pos_quote_purchases p where p.id = purchase_id and p.owner_id = auth.uid()));
create policy "own pos sessions update" on pos_quote_sessions for update using (owner_id = auth.uid()) with check (owner_id = auth.uid());

-- Alerts: the merchant reads and marks read
create policy "own alerts" on alerts for select using (owner_id = auth.uid() or is_admin());
create policy "mark alerts read" on alerts for update using (owner_id = auth.uid()) with check (owner_id = auth.uid());

grant select on partner_requests to authenticated;
