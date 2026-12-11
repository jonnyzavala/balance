-- Execute only after balance_encrypted_owner_vault.sql is present.
-- This fixture creates random, synthetic workspaces; it never selects existing app rows.
-- Every fixture and temporary helper is rolled back, including when an assertion fails.
begin;
select set_config('request.jwt.claims','{}',true);
create temporary table balance_vault_test_fixture (
  owner_id uuid default gen_random_uuid(), ordinary_only_id uuid default gen_random_uuid(),
  paired_id uuid default gen_random_uuid(), outsider_id uuid default gen_random_uuid(),
  revoked_id uuid default gen_random_uuid(), fresh_id uuid default gen_random_uuid(),
  workspace_id uuid default gen_random_uuid(), other_workspace_id uuid default gen_random_uuid(),
  code text default repeat('a',64), new_code text default repeat('b',64),
  envelope jsonb default '{"version":1,"suite":"HKDF-SHA256/A256GCM","nonce":"AAAAAAAAAAAAAAAA","ciphertext":"AAAAAAAAAAAAAAAAAAAAAAAA"}',
  next_envelope jsonb default '{"version":1,"suite":"HKDF-SHA256/A256GCM","nonce":"BBBBBBBBBBBBBBBB","ciphertext":"BBBBBBBBBBBBBBBBBBBBBBBB"}',
  rotated_envelope jsonb default '{"version":1,"suite":"HKDF-SHA256/A256GCM","nonce":"CCCCCCCCCCCCCCCC","ciphertext":"CCCCCCCCCCCCCCCCCCCCCCCC"}'
) on commit drop;
insert into balance_vault_test_fixture default values;
create temporary table balance_vault_test_checks(label text not null) on commit drop;
grant select on balance_vault_test_fixture to authenticated, anon;
grant select,insert on balance_vault_test_checks to authenticated, anon;

create function pg_temp.vault_assert(ok boolean,label text) returns void language plpgsql as $$
begin
  if ok is not true then raise exception 'Vault SQL check failed: %',label; end if;
  insert into pg_temp.balance_vault_test_checks values(label);
end $$;
create function pg_temp.vault_expect_error(action text,payload jsonb,expected text,label text)
returns void language plpgsql as $$
declare caught text;
begin
  begin
    perform public.balance_vault_rpc(action,payload);
  exception when others then
    caught := sqlstate;
  end;
  perform pg_temp.vault_assert(caught=expected,label);
end $$;

insert into balance_private.workspaces(id,snapshot)
  select workspace_id,'{"fixture":"synthetic ordinary data remains unchanged"}'::jsonb from balance_vault_test_fixture
  union all select other_workspace_id,'{}'::jsonb from balance_vault_test_fixture;
insert into balance_private.devices(uid,workspace_id,name)
  select owner_id,workspace_id,'Synthetic owner' from balance_vault_test_fixture
  union all select ordinary_only_id,workspace_id,'Synthetic ordinary device' from balance_vault_test_fixture
  union all select outsider_id,other_workspace_id,'Synthetic unrelated owner' from balance_vault_test_fixture
  union all select revoked_id,workspace_id,'Synthetic revoked device' from balance_vault_test_fixture;
update balance_private.devices set revoked_at=now()
  where uid=(select revoked_id from balance_vault_test_fixture);

select pg_temp.vault_assert(not has_table_privilege('anon','balance_vault.vaults','select'),'anonymous direct read denied');
select pg_temp.vault_assert(not has_table_privilege('authenticated','balance_vault.vaults','select'),'authenticated direct read denied');
select pg_temp.vault_assert(not has_table_privilege('authenticated','balance_vault.devices','insert'),'direct enrollment denied');
select pg_temp.vault_assert(not has_function_privilege('anon','public.balance_vault_rpc(text,jsonb)','execute'),'anonymous RPC execute denied');
select pg_temp.vault_assert(has_function_privilege('authenticated','public.balance_vault_rpc(text,jsonb)','execute'),'authenticated RPC entry exists');
select pg_temp.vault_assert((select bool_and(relrowsecurity) from pg_class where oid in ('balance_vault.vaults'::regclass,'balance_vault.devices'::regclass)),'private tables enforce RLS');
select pg_temp.vault_assert((select not prosecdef from pg_proc where oid='public.balance_vault_rpc(text,jsonb)'::regprocedure),'public wrapper is security invoker');

set local role anon;
select pg_temp.vault_expect_error('pull','{}','42501','anonymous HTTP role cannot invoke RPC');
reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub','',true);
select pg_temp.vault_expect_error('pull','{}','42501','missing identity rejected');

do $$
declare
  f pg_temp.balance_vault_test_fixture%rowtype;
  r jsonb;
  h text;
  h2 text;
begin
  select * into f from pg_temp.balance_vault_test_fixture;
  h := encode(sha256(convert_to(f.code,'UTF8')),'hex');
  h2 := encode(sha256(convert_to(f.new_code,'UTF8')),'hex');
  perform set_config('request.jwt.claim.sub',f.fresh_id::text,true);
  perform pg_temp.vault_expect_error('info','{}','42501','unregistered identity denied');
  perform pg_temp.vault_expect_error('create',jsonb_build_object('auth_hash',h,'envelope',f.envelope),'42501','unregistered identity cannot create vault');
  perform set_config('request.jwt.claim.sub',f.owner_id::text,true);
  r := public.balance_vault_rpc('info','{}');
  perform pg_temp.vault_assert(r->'exists'='false'::jsonb and r->'authorized'='false'::jsonb and not(r?'envelope'),'new owner sees setup only');
  perform pg_temp.vault_expect_error('create',jsonb_build_object('auth_hash',h,'envelope',f.envelope||'{"note":"SYNTHETIC plaintext"}'),'22023','plaintext envelope properties rejected');
  perform pg_temp.vault_expect_error('create',jsonb_build_object('auth_hash',h,'envelope',f.envelope||'{"version":2}'),'22023','unknown envelope version rejected');
  perform pg_temp.vault_expect_error('create',jsonb_build_object('auth_hash',h,'envelope',f.envelope||'{"ciphertext":"AB"}'),'22023','short ciphertext rejected');
  perform pg_temp.vault_expect_error('create',jsonb_build_object('auth_hash',h,'envelope',f.envelope||'{"ciphertext":"AAAAAAAAAAAAAAAAAAAAAAAAA"}'),'22023','noncanonical base64 length rejected');
  perform pg_temp.vault_expect_error('create',jsonb_build_object('auth_hash',h,'envelope',f.envelope||'{"nonce":"short"}'),'22023','invalid nonce rejected');
  perform pg_temp.vault_expect_error('create',jsonb_build_object('auth_hash',h,'envelope',f.envelope,'plaintext','SYNTHETIC'),'22023','unexpected request properties rejected');
  r := public.balance_vault_rpc('create',jsonb_build_object('auth_hash',h,'envelope',f.envelope));
  perform pg_temp.vault_assert(r->>'workspace'=f.workspace_id::text and r->>'revision'='1' and r->>'key_epoch'='1' and r->'envelope'=f.envelope,'create returns encrypted revision one');
  perform pg_temp.vault_expect_error('create',jsonb_build_object('auth_hash',h2,'envelope',f.next_envelope),'23505','existing vault cannot be replaced by setup');

  perform set_config('request.jwt.claim.sub',f.ordinary_only_id::text,true);
  r := public.balance_vault_rpc('info','{}');
  perform pg_temp.vault_assert(r->'exists'='true'::jsonb and r->'authorized'='false'::jsonb and not(r?'envelope') and not(r?'revision') and not(r?'key_epoch'),'ordinary owner has no private metadata');
  perform pg_temp.vault_expect_error('pull','{}','42501','ordinary owner cannot pull ciphertext');
  perform pg_temp.vault_expect_error('devices','{}','42501','ordinary owner cannot list private devices');
  perform pg_temp.vault_expect_error('push',jsonb_build_object('expected',1,'expected_epoch',1,'envelope',f.next_envelope),'42501','ordinary owner cannot overwrite vault');
  perform pg_temp.vault_expect_error('join',jsonb_build_object('code',repeat('d',64),'name','Synthetic device'),'42501','wrong enrollment credential rejected');
  perform pg_temp.vault_expect_error('join',jsonb_build_object('code','balance1-'||f.code,'name','Synthetic device'),'42501','master-key-shaped request rejected');

  perform set_config('request.jwt.claim.sub',f.paired_id::text,true);
  r := public.balance_vault_rpc('join',jsonb_build_object('code',f.code,'name','Synthetic second device'));
  perform pg_temp.vault_assert(r->>'workspace'=f.workspace_id::text and r->'envelope'=f.envelope,'derived credential enrolls new device');
  r := public.balance_rpc('pull','{}');
  perform pg_temp.vault_assert(r->'snapshot'='{"fixture":"synthetic ordinary data remains unchanged"}'::jsonb,'new key also joins ordinary workspace without changing snapshot');
  r := public.balance_vault_rpc('push',jsonb_build_object('expected',1,'expected_epoch',1,'envelope',f.next_envelope));
  perform pg_temp.vault_assert(r->'conflict'='false'::jsonb and r->>'revision'='2' and r->>'key_epoch'='1','authorized encrypted write advances revision');
  r := public.balance_vault_rpc('push',jsonb_build_object('expected',1,'expected_epoch',1,'envelope',f.envelope));
  perform pg_temp.vault_assert(r->'conflict'='true'::jsonb and r->>'revision'='2' and r->'envelope'=f.next_envelope,'stale write preserves current encrypted copy');
  r := public.balance_vault_rpc('push',jsonb_build_object('expected',2,'expected_epoch',2,'envelope',f.envelope));
  perform pg_temp.vault_assert(r->'conflict'='true'::jsonb and r->>'revision'='2','incorrect key epoch cannot overwrite');
  perform pg_temp.vault_expect_error('push',jsonb_build_object('expected',2.5,'expected_epoch',1,'envelope',f.envelope),'22023','fractional revision rejected');
  perform pg_temp.vault_expect_error('push',jsonb_build_object('expected','2','expected_epoch',1,'envelope',f.envelope),'22023','string revision rejected');
  perform pg_temp.vault_expect_error('push',jsonb_build_object('expected',2,'expected_epoch',1,'envelope',f.envelope,'workspace',f.other_workspace_id),'22023','client cannot select another workspace');

  perform set_config('request.jwt.claim.sub',f.outsider_id::text,true);
  perform pg_temp.vault_expect_error('pull','{}','42501','unrelated owner denied');
  perform pg_temp.vault_expect_error('join',jsonb_build_object('code',f.code,'name','Synthetic unrelated device'),'42501','existing other workspace cannot silently move');
  perform set_config('request.jwt.claim.sub',f.revoked_id::text,true);
  perform pg_temp.vault_expect_error('join',jsonb_build_object('code',f.code,'name','Synthetic revoked device'),'42501','revoked ordinary identity cannot re-enroll');
  perform pg_temp.vault_expect_error('pull','{}','42501','revoked ordinary identity cannot read');

  perform set_config('request.jwt.claim.sub',f.owner_id::text,true);
  perform pg_temp.vault_expect_error('rotate',jsonb_build_object('code',repeat('e',64),'expected',2,'expected_epoch',1,'auth_hash',h2,'envelope',f.rotated_envelope),'42501','rotation requires current derived credential');
  perform pg_temp.vault_expect_error('rotate',jsonb_build_object('code',f.code,'expected',2,'expected_epoch',1,'auth_hash',h,'envelope',f.rotated_envelope),'22023','rotation cannot retain old enrollment credential');
  perform pg_temp.vault_expect_error('rotate',jsonb_build_object('code',f.code,'expected',2,'expected_epoch',1,'auth_hash',h2,'envelope',f.next_envelope),'22023','rotation requires a newly encrypted copy');
  r := public.balance_vault_rpc('rotate',jsonb_build_object('code',f.code,'expected',2,'expected_epoch',1,'auth_hash',h2,'envelope',f.rotated_envelope));
  perform pg_temp.vault_assert(r->'conflict'='false'::jsonb and r->>'revision'='3' and r->>'key_epoch'='2' and r->'envelope'=f.rotated_envelope,'rotation advances encrypted revision and epoch atomically');
  r := public.balance_vault_rpc('push',jsonb_build_object('expected',2,'expected_epoch',1,'envelope',f.next_envelope));
  perform pg_temp.vault_assert(r->'conflict'='true'::jsonb and r->>'revision'='3' and r->>'key_epoch'='2','stale same-device tab cannot overwrite rotated vault');
  perform pg_temp.vault_expect_error('join',jsonb_build_object('code',f.code,'name','Synthetic owner'),'42501','old key cannot re-enroll current identity');
  r := public.balance_vault_rpc('devices','{}');
  perform pg_temp.vault_assert(jsonb_array_length(r->'devices')=2 and (select count(*) from jsonb_array_elements(r->'devices') as dev where dev->'active'='true'::jsonb)=1,'only rotating private device remains authorized');

  perform set_config('request.jwt.claim.sub',f.paired_id::text,true);
  perform pg_temp.vault_expect_error('pull','{}','42501','rotation removes other private device access');
  perform pg_temp.vault_expect_error('push',jsonb_build_object('expected',3,'expected_epoch',2,'envelope',f.next_envelope),'42501','revoked private device cannot write even with current revision');
  r := public.balance_rpc('pull','{}');
  perform pg_temp.vault_assert(r->>'workspace'=f.workspace_id::text,'private rotation preserves ordinary pairing');
  perform pg_temp.vault_expect_error('join',jsonb_build_object('code',f.code,'name','Synthetic second device'),'42501','old key cannot reactivate other device');
  r := public.balance_vault_rpc('join',jsonb_build_object('code',f.new_code,'name','Synthetic second device'));
  perform pg_temp.vault_assert(r->>'key_epoch'='2' and r->'envelope'=f.rotated_envelope,'new key explicitly re-enrolls private-only revoked device');
  perform set_config('request.jwt.claim.sub',f.fresh_id::text,true);
  perform pg_temp.vault_expect_error('join',jsonb_build_object('code',f.code,'name','Synthetic fresh device'),'42501','old key cannot enroll a fresh identity');
  r := public.balance_vault_rpc('join',jsonb_build_object('code',f.new_code,'name','Synthetic fresh device'));
  perform pg_temp.vault_assert(r->>'key_epoch'='2' and r->'envelope'=f.rotated_envelope,'new key recovers on fresh device');

  perform set_config('request.jwt.claim.sub',f.owner_id::text,true);
  perform public.balance_rpc('revoke',jsonb_build_object('id',f.paired_id));
  perform set_config('request.jwt.claim.sub',f.paired_id::text,true);
  perform pg_temp.vault_expect_error('pull','{}','42501','ordinary revocation also blocks enrolled private device');
  perform pg_temp.vault_expect_error('join',jsonb_build_object('code',f.new_code,'name','Synthetic revoked device'),'42501','ordinary revocation cannot be bypassed with valid new key');
end $$;
reset role;

select pg_temp.vault_assert((select snapshot from balance_private.workspaces where id=(select workspace_id from balance_vault_test_fixture))='{"fixture":"synthetic ordinary data remains unchanged"}'::jsonb,'ordinary snapshot preserved throughout');
select pg_temp.vault_assert((select revision from balance_vault.vaults where workspace_id=(select workspace_id from balance_vault_test_fixture))=3,'rejected writes did not advance encrypted revision');
select pg_temp.vault_assert((select auth_hash from balance_vault.vaults where workspace_id=(select workspace_id from balance_vault_test_fixture))=(select encode(sha256(convert_to(new_code,'UTF8')),'hex') from balance_vault_test_fixture),'server stores only enrollment hash');
select count(*)::integer as vault_database_checks from balance_vault_test_checks;
rollback;
