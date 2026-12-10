-- Local RLS check for the v2 quote tables. Run against a scratch database after the migrations.
-- Expects Supabase-style auth.uid() reading request.jwt.claim.sub.
\set ON_ERROR_STOP 1
grant usage on schema public to authenticated;
grant select, insert, update on all tables in schema public to authenticated;

insert into auth.users (id) values
 ('00000000-0000-0000-0000-00000000000a'),  -- merchant A
 ('00000000-0000-0000-0000-00000000000b'),  -- merchant B
 ('00000000-0000-0000-0000-0000000000a1'),  -- Tap Swipe quoter
 ('00000000-0000-0000-0000-0000000000b1');  -- Partner Two quoter
insert into profiles (id) select id from auth.users on conflict do nothing;

insert into partners (id, name, is_affiliated) values
 ('10000000-0000-0000-0000-000000000001', 'Tap Swipe', true),
 ('10000000-0000-0000-0000-000000000002', 'Partner Two', false);
insert into partner_members values
 ('00000000-0000-0000-0000-0000000000a1', '10000000-0000-0000-0000-000000000001', 'quoter'),
 ('00000000-0000-0000-0000-0000000000b1', '10000000-0000-0000-0000-000000000002', 'quoter');

insert into businesses (id, owner_id, name) values ('20000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a', 'Secret Cafe LLC');
insert into quote_requests (id, owner_id, business_id, summary, consent_at, expires_at) values
 ('30000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a', '20000000-0000-0000-0000-000000000001',
  '{"industry":"restaurant","monthly_volume_cents":5000000}', now(), now() + interval '3 days');
insert into quote_request_partners (request_id, partner_id) values
 ('30000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001'),
 ('30000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000002');

set role authenticated;
-- Each partner submits its own quote
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000a1';
insert into quotes (request_id, partner_id, pricing_model, pricing) values ('30000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', 'interchange_plus', '{"markupBps":30}');
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000b1';
insert into quotes (request_id, partner_id, pricing_model, pricing) values ('30000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000002', 'flat_rate', '{"cardPresentBps":260}');

select 'partner two sees quotes: ' || count(*) || ' (expect 1)' from quotes;
select 'partner two sees requests via view: ' || count(*) || ' (expect 1)' from partner_requests;
select 'partner two reads businesses: ' || count(*) || ' (expect 0)' from businesses;
select 'partner two reads quote_requests table: ' || count(*) || ' (expect 0)' from quote_requests;

-- A partner cannot quote as another partner
do $$ begin
  insert into quotes (request_id, partner_id, pricing_model, pricing) values ('30000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', 'flat_rate', '{}');
  raise exception 'FAIL: impersonation allowed';
exception when insufficient_privilege or unique_violation then raise notice 'ok: cannot quote as another partner';
end $$;

set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
select 'merchant A sees quotes: ' || count(*) || ' (expect 2)' from quotes;
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000b';
select 'merchant B sees quotes: ' || count(*) || ' (expect 0)' from quotes;
reset role;
