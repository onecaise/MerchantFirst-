-- Local check for read limits (20261210120000_read_limits.sql). Run against a scratch database after the migrations.
-- Expects Supabase-style auth.uid() reading request.jwt.claim.sub. Not yet run: the Supabase project doesn't exist yet.
\set ON_ERROR_STOP 1

insert into auth.users (id) values
 ('00000000-0000-0000-0000-0000000000c1'),  -- free user at the daily limit
 ('00000000-0000-0000-0000-0000000000c2'),  -- free user with 5 rejections
 ('00000000-0000-0000-0000-0000000000c3'),  -- free user at the monthly limit
 ('00000000-0000-0000-0000-0000000000c4'),  -- Monitor subscriber with 12 reads this month
 ('00000000-0000-0000-0000-0000000000c5'),  -- fresh user
 ('00000000-0000-0000-0000-0000000000c6');  -- free user with 4 reads today, for reservations
insert into profiles (id) select id from auth.users on conflict do nothing;
insert into monitor_subscriptions (owner_id, level, status) values ('00000000-0000-0000-0000-0000000000c4', 's', 'active');

-- c1: 5 reads in the last day
insert into statement_reads (user_id, file_hash, status, created_at)
select '00000000-0000-0000-0000-0000000000c1', repeat('a', 64), 'read', now() - make_interval(hours => g) from generate_series(1, 5) g;
-- c2: 5 rejections in the last 2 hours
insert into statement_reads (user_id, file_hash, status, created_at)
select '00000000-0000-0000-0000-0000000000c2', repeat('b', 64), 'rejected_gatekeeper', now() - make_interval(mins => g * 20) from generate_series(1, 5) g;
-- c3: 10 reads over the last 30 days, none today
insert into statement_reads (user_id, file_hash, status, created_at)
select '00000000-0000-0000-0000-0000000000c3', repeat('c', 64), 'needs_review', now() - make_interval(days => g * 2) from generate_series(1, 10) g;
-- c4: 12 reads over the month (over the free limit, under Monitor's 15), plus reused copies that don't count
insert into statement_reads (user_id, file_hash, status, created_at)
select '00000000-0000-0000-0000-0000000000c4', repeat('d', 64), 'read', now() - make_interval(days => g * 2) from generate_series(1, 12) g;
insert into statement_reads (user_id, file_hash, status, reused)
select '00000000-0000-0000-0000-0000000000c4', repeat('d', 64), 'read', true from generate_series(1, 5);

do $$
declare r record;
begin
  select * into r from can_read_statement('00000000-0000-0000-0000-0000000000c1');
  assert not r.allowed and r.code = 'daily_limit', 'c1 should hit the daily limit';
  select * into r from can_read_statement('00000000-0000-0000-0000-0000000000c2');
  assert not r.allowed and r.code = 'blocked' and r.retry_at > now() + interval '23 hours', 'c2 should be blocked ~24h';
  select * into r from can_read_statement('00000000-0000-0000-0000-0000000000c3');
  assert not r.allowed and r.code = 'monthly_limit', 'c3 should hit the monthly limit';
  select * into r from can_read_statement('00000000-0000-0000-0000-0000000000c4');
  assert r.allowed and r.code = 'ok', 'c4 (Monitor) should still be allowed';
  select * into r from can_read_statement('00000000-0000-0000-0000-0000000000c5');
  assert r.allowed, 'c5 should be allowed';
end $$;

-- Reservations. c6 has 4 reads today: the 5th is allowed and reserved; a parallel 6th is refused while it runs.
insert into statement_reads (user_id, file_hash, status, created_at)
select '00000000-0000-0000-0000-0000000000c6', repeat('a', 64), 'read', now() - make_interval(hours => g) from generate_series(1, 4) g;
create temp table reservation (id uuid);
do $
declare r record;
begin
  select * into r from can_read_statement('00000000-0000-0000-0000-0000000000c6');
  assert r.allowed and r.read_id is not null, 'c6 5th read should be allowed and reserved';
  assert (select status from statement_reads where id = r.read_id) = 'reserved', 'reservation row not inserted';
  insert into reservation values (r.read_id);
  select * into r from can_read_statement('00000000-0000-0000-0000-0000000000c6');
  assert not r.allowed and r.code = 'daily_limit' and r.read_id is null, 'reservation should hold the 5th place';
end $;

-- The Edge Function finishes it: the row becomes a read and stays counted.
update statement_reads set status = 'read', estimated_cost_cents = 12 where id = (select id from reservation);
do $
declare r record;
begin
  select * into r from can_read_statement('00000000-0000-0000-0000-0000000000c6');
  assert not r.allowed and r.code = 'daily_limit', 'finished read should still count';
end $;

-- Abandoned: a reservation older than 15 minutes is released for the user's limits but its cost still counts.
update statement_reads set status = 'reserved', estimated_cost_cents = 7, created_at = now() - interval '16 minutes'
where id = (select id from reservation);
do $
declare r record; spent_before bigint := daily_read_cost_cents();
begin
  select * into r from can_read_statement('00000000-0000-0000-0000-0000000000c6');
  assert r.allowed and r.read_id is not null, 'abandoned reservation should be released';
  assert (select status from statement_reads where id = (select id from reservation)) = 'failed', 'abandoned reservation should be marked failed';
  assert daily_read_cost_cents() = spent_before, 'abandoned reservation cost should still count toward the budget';
end $;

-- Two sessions at once can't both take the last place: the advisory lock makes the second wait for the first to
-- commit, then it sees the first reservation. (Needs two connections; check by hand with two psql sessions:
--   begin; select * from can_read_statement('<c7>');   -- in both, before either commits)

-- Global budget: push today's spend to the cap and everyone is paused.
insert into statement_reads (user_id, file_hash, status, estimated_cost_cents)
values ('00000000-0000-0000-0000-0000000000c5', repeat('e', 64), 'failed', 2500);
do $$
declare r record;
begin
  select * into r from can_read_statement('00000000-0000-0000-0000-0000000000c5');
  assert not r.allowed and r.code = 'busy', 'budget reached: busy';
end $$;

-- RLS: a user sees only their own rows and can't write any.
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000c1';
do $$
begin
  assert (select count(*) from statement_reads where user_id <> auth.uid()) = 0, 'other users rows visible';
  assert (select count(*) from statement_reads) = 5, 'own rows not visible';
  begin
    insert into statement_reads (user_id, file_hash, status) values (auth.uid(), repeat('f', 64), 'read');
    raise exception 'user insert should fail';
  exception when insufficient_privilege then null;
  end;
  begin
    perform can_read_statement(auth.uid());
    raise exception 'users should not call can_read_statement';
  exception when insufficient_privilege then null;
  end;
end $$;
reset role;

\echo 'read limits check passed'
