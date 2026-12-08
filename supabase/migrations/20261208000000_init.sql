-- Business Savings App — initial schema (Basic tier foundation)
-- Silver (hardware) and Gold (monitoring) tables come in later migrations.
-- Money is stored in integer cents. Rates are stored in basis points (1 bp = 0.01%).

create extension if not exists pgcrypto;

-- ───────────────────────── Enums ─────────────────────────
create type platform as enum ('new_business', 'established_business');
create type tier as enum ('none', 'basic', 'silver', 'gold');
create type document_kind as enum ('statement', 'quote', 'proposal', 'contract');
create type document_status as enum (
  'uploaded', 'queued', 'extracting', 'needs_review', 'ready', 'failed'
);
create type fee_bucket as enum ('interchange', 'card_brand', 'processor_markup', 'junk', 'unknown');
create type pricing_model as enum (
  'interchange_plus', 'tiered', 'flat_rate', 'subscription', 'unknown'
);
create type option_kind as enum ('partner', 'stay_and_renegotiate');
create type lead_status as enum ('sent', 'contacted', 'signed', 'lost');

-- ───────────────────────── Profiles ─────────────────────────
create table profiles (
  id uuid primary key references auth.users on delete cascade,
  platform platform,
  tier tier not null default 'none',          -- set only by the RevenueCat webhook (service role)
  is_admin boolean not null default false,
  created_at timestamptz not null default now()
);

create or replace function is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select is_admin from profiles where id = auth.uid()), false);
$$;

-- Create a profile row on sign-up
create or replace function handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into profiles (id) values (new.id);
  return new;
end; $$;

create trigger on_auth_user_created
  after insert on auth.users for each row execute function handle_new_user();

-- ───────────────────────── Businesses & questionnaire ─────────────────────────
create table businesses (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references profiles on delete cascade,
  name text,
  industry text,                 -- category that drives interchange + partner fit
  mcc text,                      -- merchant category code if known
  zip text,
  payment_mix jsonb not null default '{}',   -- {"in_person":0.7,"online":0.2,"phone":0.05,"invoice":0.05}
  avg_ticket_cents bigint,
  monthly_volume_cents bigint,   -- pre-filled from statement, confirmed by merchant
  current_equipment jsonb not null default '[]',
  priority text check (priority in ('lowest_cost','next_day_funding','better_pos','pass_fees')),
  has_early_termination_fee boolean,
  early_termination_fee_cents bigint,
  contract_end_date date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on businesses (owner_id);

-- ───────────────────────── Documents (statements / quotes) ─────────────────────────
create table documents (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references businesses on delete cascade,
  owner_id uuid not null references profiles on delete cascade,
  kind document_kind not null default 'statement',
  storage_paths text[] not null,          -- one per page/photo, in bucket "statements"
  status document_status not null default 'uploaded',
  processor_name text,
  period_start date,
  period_end date,
  confidence numeric(4,3) check (confidence between 0 and 1),
  error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on documents (owner_id);
create index on documents (status) where status in ('queued','needs_review');

create table statement_summaries (
  document_id uuid primary key references documents on delete cascade,
  pricing_model pricing_model not null default 'unknown',
  total_volume_cents bigint not null,
  transaction_count integer not null,
  total_fees_cents bigint not null,
  effective_rate_bps numeric(8,2) generated always as
    (case when total_volume_cents > 0 then total_fees_cents::numeric * 10000 / total_volume_cents end) stored,
  card_mix jsonb not null default '{}',   -- {"visa":0.5,"mastercard":0.3,"amex":0.1,"discover":0.1}
  interchange_is_estimate boolean not null default false
);

create table line_items (
  id uuid primary key default gen_random_uuid(),
  document_id uuid not null references documents on delete cascade,
  raw_name text not null,                 -- exactly as printed on the statement
  amount_cents bigint not null,
  fee_type text,                          -- normalized type from fee_dictionary
  bucket fee_bucket not null default 'unknown',
  is_estimate boolean not null default false,
  item_count integer,
  rate_bps numeric(8,2),
  per_item_cents numeric(10,2),
  page integer
);
create index on line_items (document_id);

-- ───────────────────────── Reference data (admin-managed) ─────────────────────────
create table fee_dictionary (
  id uuid primary key default gen_random_uuid(),
  alias text not null,                    -- lowercase, as processors print it
  fee_type text not null,                 -- normalized, e.g. 'pci_non_compliance'
  bucket fee_bucket not null,
  explanation text,                       -- plain-words explanation shown to merchant
  unique (alias)
);

create table interchange_rates (
  id uuid primary key default gen_random_uuid(),
  network text not null check (network in ('visa','mastercard','discover','amex')),
  category text not null,                 -- program/category name
  industry text,                          -- null = applies to all
  card_present boolean,
  rate_bps numeric(8,2) not null,
  per_item_cents numeric(10,2) not null default 0,
  effective_from date not null,
  effective_to date
);
create index on interchange_rates (network, effective_from);

create table card_brand_fees (
  id uuid primary key default gen_random_uuid(),
  network text not null,
  fee_name text not null,
  rate_bps numeric(8,2) not null default 0,
  per_item_cents numeric(10,2) not null default 0,
  effective_from date not null,
  effective_to date
);

-- ───────────────────────── Partners (admin-managed, contracted pricing is confidential) ─────────────────────────
create table partners (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  is_affiliated boolean not null default false,   -- true for Tap Swipe: disclosed on screen
  active boolean not null default true,
  pricing_model pricing_model not null,
  pricing jsonb not null,          -- see packages/engine/src/types.ts PartnerPricing
  eligibility jsonb not null default '{}',
  switching_costs jsonb not null default '{}',
  referral_terms text,
  pricing_updated_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

-- What merchants are allowed to see about a partner (no contracted rates)
create view partners_public as
  select id, name, is_affiliated, pricing_model, pricing_updated_at
  from partners where active;

-- ───────────────────────── Analyses & savings options ─────────────────────────
create table analyses (
  id uuid primary key default gen_random_uuid(),
  document_id uuid not null references documents on delete cascade,
  business_id uuid not null references businesses on delete cascade,
  owner_id uuid not null references profiles on delete cascade,
  engine_version text not null,
  no_better_option boolean not null default false,
  created_at timestamptz not null default now()
);
create index on analyses (owner_id);

create table savings_options (
  id uuid primary key default gen_random_uuid(),
  analysis_id uuid not null references analyses on delete cascade,
  kind option_kind not null,
  partner_id uuid references partners,
  rank integer not null,
  projected_monthly_cost_cents bigint not null,
  monthly_savings_cents bigint not null,
  annual_savings_cents bigint not null,
  switching_cost_cents bigint not null default 0,
  net_first_year_savings_cents bigint not null,
  is_affiliated boolean not null default false,
  assumptions jsonb not null default '[]',   -- every figure must trace back to these
  changes jsonb not null default '{}',       -- new terminal, funding speed, contract length
  junk_fees_to_remove jsonb                  -- for stay_and_renegotiate
);
create index on savings_options (analysis_id);

create table leads (
  id uuid primary key default gen_random_uuid(),
  savings_option_id uuid not null references savings_options on delete cascade,
  owner_id uuid not null references profiles on delete cascade,
  partner_id uuid not null references partners,
  status lead_status not null default 'sent',
  referral_payout_cents bigint,
  created_at timestamptz not null default now()
);

-- ───────────────────────── Row-level security ─────────────────────────
alter table profiles enable row level security;
alter table businesses enable row level security;
alter table documents enable row level security;
alter table statement_summaries enable row level security;
alter table line_items enable row level security;
alter table fee_dictionary enable row level security;
alter table interchange_rates enable row level security;
alter table card_brand_fees enable row level security;
alter table partners enable row level security;
alter table analyses enable row level security;
alter table savings_options enable row level security;
alter table leads enable row level security;

-- Profiles: read own; only platform may be changed by the user (tier/is_admin are server-set)
create policy "own profile read" on profiles for select using (id = auth.uid() or is_admin());
create policy "own profile update" on profiles for update using (id = auth.uid())
  with check (id = auth.uid());
revoke update on profiles from authenticated;
grant update (platform) on profiles to authenticated;

-- Merchant-owned tables
create policy "own businesses" on businesses for all
  using (owner_id = auth.uid() or is_admin()) with check (owner_id = auth.uid());
create policy "own documents read" on documents for select using (owner_id = auth.uid() or is_admin());
create policy "own documents insert" on documents for insert with check (owner_id = auth.uid());
create policy "own documents delete" on documents for delete using (owner_id = auth.uid());
create policy "admin documents update" on documents for update using (is_admin());

create policy "own summaries" on statement_summaries for select using (
  is_admin() or exists (select 1 from documents d where d.id = document_id and d.owner_id = auth.uid()));
create policy "own line items" on line_items for select using (
  is_admin() or exists (select 1 from documents d where d.id = document_id and d.owner_id = auth.uid()));
create policy "admin line items" on line_items for update using (is_admin());

create policy "own analyses" on analyses for select using (owner_id = auth.uid() or is_admin());
create policy "own options" on savings_options for select using (
  is_admin() or exists (select 1 from analyses a where a.id = analysis_id and a.owner_id = auth.uid()));
create policy "own leads read" on leads for select using (owner_id = auth.uid() or is_admin());
create policy "own leads insert" on leads for insert with check (owner_id = auth.uid());
create policy "admin leads update" on leads for update using (is_admin());

-- Reference data: anyone signed in can read fee explanations; admins write
create policy "read fee dictionary" on fee_dictionary for select using (auth.role() = 'authenticated');
create policy "admin fee dictionary" on fee_dictionary for all using (is_admin()) with check (is_admin());
create policy "admin interchange" on interchange_rates for all using (is_admin()) with check (is_admin());
create policy "admin brand fees" on card_brand_fees for all using (is_admin()) with check (is_admin());
create policy "admin partners" on partners for all using (is_admin()) with check (is_admin());
grant select on partners_public to authenticated;

-- ───────────────────────── Storage: private statements bucket ─────────────────────────
-- Files live at statements/<user id>/<document id>/<page>.<ext>
insert into storage.buckets (id, name, public) values ('statements', 'statements', false)
  on conflict (id) do nothing;

create policy "upload own statements" on storage.objects for insert to authenticated
  with check (bucket_id = 'statements' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "read own statements" on storage.objects for select to authenticated
  using (bucket_id = 'statements' and ((storage.foldername(name))[1] = auth.uid()::text or is_admin()));
create policy "delete own statements" on storage.objects for delete to authenticated
  using (bucket_id = 'statements' and (storage.foldername(name))[1] = auth.uid()::text);

-- ───────────────────────── updated_at ─────────────────────────
create or replace function touch_updated_at() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end; $$;
create trigger businesses_touch before update on businesses for each row execute function touch_updated_at();
create trigger documents_touch before update on documents for each row execute function touch_updated_at();
