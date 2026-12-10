-- Read limits: stop junk uploads from running up Claude API costs.
--
-- Every statement upload that reaches the read-statement Edge Function leaves one row in statement_reads with what
-- happened and what it cost. can_read_statement() turns those rows into a yes/no before any work is done.
-- The same rules live in packages/reader/src/limits.ts (tested there); keep the defaults below equal to READ_LIMITS.

-- ───────────────────────── Settings (one row, admin-editable, no migration needed to change) ─────────────────────────
create table read_limit_settings (
  id boolean primary key default true check (id),   -- exactly one row
  free_daily_reads integer not null default 5,
  free_monthly_reads integer not null default 10,
  monitor_daily_reads integer not null default 5,
  monitor_monthly_reads integer not null default 15,
  rejections_to_block integer not null default 5,
  rejection_window_hours integer not null default 24,
  block_hours integer not null default 24,
  daily_read_budget_cents integer not null default 2500  -- DAILY_READ_BUDGET_CENTS: $25 across all users
);
insert into read_limit_settings default values;

alter table read_limit_settings enable row level security;
create policy "admins manage read limits" on read_limit_settings for all to authenticated
  using (is_admin()) with check (is_admin());

-- ───────────────────────── Reads ─────────────────────────
create type statement_read_status as enum (
  'rejected_precheck',    -- failed a free check (type, size, pages, keywords); cost 0
  'rejected_gatekeeper',  -- page 1 wasn't a card processing statement; cost of the gatekeeper call
  'read',                 -- fully read, shown to the merchant
  'needs_review',         -- fully read, held for an admin (confidence < 0.85)
  'failed'                -- a paid call errored; cost still counts toward the daily budget, not the user's limits
);

create table statement_reads (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles on delete cascade,
  document_id uuid references documents on delete set null,
  file_hash text not null check (file_hash ~ '^[0-9a-f]{64}$'),   -- SHA-256 of the upload, never its contents
  status statement_read_status not null,
  estimated_cost_cents integer not null default 0 check (estimated_cost_cents >= 0),
  reused boolean not null default false,   -- identical file already read: earlier result copied, nothing paid
  created_at timestamptz not null default now()
);
create index on statement_reads (user_id, created_at desc);
create index on statement_reads (user_id, file_hash);
create index on statement_reads (created_at);

-- Users read their own rows. No insert/update/delete policies: only the service role (which bypasses RLS) writes.
alter table statement_reads enable row level security;
create policy "users read own statement reads" on statement_reads for select to authenticated
  using (user_id = auth.uid() or is_admin());
revoke insert, update, delete on statement_reads from anon, authenticated;

-- ───────────────────────── Global daily spend ─────────────────────────
-- Estimated Claude API spend for one UTC day, all users.
create or replace function daily_read_cost_cents(day date default (now() at time zone 'utc')::date)
returns bigint
language sql stable security definer set search_path = public as $$
  select coalesce(sum(estimated_cost_cents), 0)::bigint
  from statement_reads
  where created_at >= (day::timestamp at time zone 'utc')
    and created_at < ((day + 1)::timestamp at time zone 'utc');
$$;

-- ───────────────────────── The gate ─────────────────────────
-- May this user have a statement read now? Checked in order: blocked for rejections, daily limit, monthly limit,
-- global daily budget. code is one of ok | blocked | daily_limit | monthly_limit | busy; the app's wording for each
-- is LIMIT_MESSAGES in packages/reader/src/limits.ts ("Reading is busy, try again later." for busy).
create or replace function can_read_statement(u uuid)
returns table (allowed boolean, code text, retry_at timestamptz)
language plpgsql stable security definer set search_path = public as $$
declare
  s read_limit_settings%rowtype;
  monitor boolean;
  until_ts timestamptz;
  day_count integer;
  day_oldest timestamptz;
  month_count integer;
  month_oldest timestamptz;
begin
  select * into s from read_limit_settings where id;
  monitor := has_monitor(u);

  -- 1. Blocked: any rejection in the last block_hours that was the Nth inside its rejection window starts a block.
  select max(r.created_at) + make_interval(hours => s.block_hours) into until_ts
  from statement_reads r
  where r.user_id = u
    and r.status in ('rejected_precheck', 'rejected_gatekeeper')
    and r.created_at > now() - make_interval(hours => s.block_hours)
    and r.created_at <= now()
    and (select count(*) from statement_reads r2
         where r2.user_id = u
           and r2.status in ('rejected_precheck', 'rejected_gatekeeper')
           and r2.created_at > r.created_at - make_interval(hours => s.rejection_window_hours)
           and r2.created_at <= r.created_at) >= s.rejections_to_block;
  if until_ts is not null and until_ts > now() then
    return query select false, 'blocked'::text, until_ts;
    return;
  end if;

  -- 2 and 3. Full reads in the last 24 hours and the last 30 days. Reused results and failures don't count.
  select count(*), min(created_at) into day_count, day_oldest
  from statement_reads
  where user_id = u and status in ('read', 'needs_review') and not reused
    and created_at > now() - interval '24 hours' and created_at <= now();
  if day_count >= (case when monitor then s.monitor_daily_reads else s.free_daily_reads end) then
    return query select false, 'daily_limit'::text, day_oldest + interval '24 hours';
    return;
  end if;

  select count(*), min(created_at) into month_count, month_oldest
  from statement_reads
  where user_id = u and status in ('read', 'needs_review') and not reused
    and created_at > now() - interval '30 days' and created_at <= now();
  if month_count >= (case when monitor then s.monitor_monthly_reads else s.free_monthly_reads end) then
    return query select false, 'monthly_limit'::text, month_oldest + interval '30 days';
    return;
  end if;

  -- 4. Everyone: pause reading once today's estimated spend reaches the budget. Resumes at the next UTC midnight.
  if daily_read_cost_cents() >= s.daily_read_budget_cents then
    return query select false, 'busy'::text, (((now() at time zone 'utc')::date + 1)::timestamp at time zone 'utc');
    return;
  end if;

  return query select true, 'ok'::text, null::timestamptz;
end; $$;

-- Only the Edge Function (service role) asks. Users can't probe other users' limits or the spend total.
revoke execute on function can_read_statement(uuid) from public, anon, authenticated;
revoke execute on function daily_read_cost_cents(date) from public, anon, authenticated;
grant execute on function can_read_statement(uuid) to service_role;
grant execute on function daily_read_cost_cents(date) to service_role;

-- ───────────────────────── Storage: hard caps on the statements bucket ─────────────────────────
-- 10 MB per file and only statement file types, enforced by Storage before the function ever runs.
update storage.buckets
set file_size_limit = 10485760,
    allowed_mime_types = array['application/pdf', 'image/jpeg', 'image/png', 'image/heic', 'image/heif']
where id = 'statements';
