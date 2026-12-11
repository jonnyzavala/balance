-- Additive encrypted private-record storage. Apply after the ordinary owner-sync migrations.
-- The browser keeps its master key; code is a separately derived enrollment credential.
-- No ordinary snapshot, existing device grant, or legacy recovery key is rewritten here.
create schema balance_vault;
revoke all on schema balance_vault from public, anon, authenticated;
grant usage on schema balance_vault to authenticated;

create function balance_vault.valid_envelope(value jsonb)
returns boolean language plpgsql immutable set search_path = '' as $$
declare
  n text;
  c text;
  raw bytea;
begin
  if value is null or pg_catalog.jsonb_typeof(value) is distinct from 'object' then return false; end if;
  if (select pg_catalog.count(*) from pg_catalog.jsonb_object_keys(value)) <> 4
     or not (value ?& array['version','suite','nonce','ciphertext'])
     or value->'version' is distinct from '1'::jsonb
     or value->>'suite' is distinct from 'HKDF-SHA256/A256GCM'
     or pg_catalog.jsonb_typeof(value->'nonce') is distinct from 'string'
     or pg_catalog.jsonb_typeof(value->'ciphertext') is distinct from 'string' then return false; end if;
  n := value->>'nonce';
  c := value->>'ciphertext';
  if n !~ '^[A-Za-z0-9_-]{16}$' or pg_catalog.length(c) not between 24 and 1398123
     or c !~ '^[A-Za-z0-9_-]+$' or pg_catalog.length(c) % 4 = 1 then return false; end if;
  raw := pg_catalog.decode(pg_catalog.translate(c,'-_','+/') || pg_catalog.repeat('=',(4-pg_catalog.length(c)%4)%4),'base64');
  if pg_catalog.octet_length(raw) not between 18 and 1048592 then return false; end if;
  return pg_catalog.translate(pg_catalog.replace(pg_catalog.encode(raw,'base64'),E'\n',''),E'+/=','-_') = c;
exception when others then
  return false;
end $$;
revoke all on function balance_vault.valid_envelope(jsonb) from public, anon, authenticated;

create table balance_vault.vaults (
  workspace_id uuid primary key references balance_private.workspaces(id) on delete cascade,
  auth_hash text not null unique check(auth_hash ~ '^[0-9a-f]{64}$'),
  revision bigint not null default 1 check(revision between 1 and 9007199254740991),
  key_epoch bigint not null default 1 check(key_epoch between 1 and 9007199254740991),
  envelope jsonb not null check(balance_vault.valid_envelope(envelope)),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table balance_vault.devices (
  uid uuid primary key references balance_private.devices(uid) on delete cascade,
  workspace_id uuid not null references balance_vault.vaults(workspace_id) on delete cascade,
  key_epoch bigint not null check(key_epoch between 1 and 9007199254740991),
  created_at timestamptz not null default now(),
  last_seen timestamptz not null default now(),
  revoked_at timestamptz
);
create index on balance_vault.devices(workspace_id);
alter table balance_vault.vaults enable row level security;
alter table balance_vault.devices enable row level security;
revoke all on all tables in schema balance_vault from public, anon, authenticated;
create policy no_direct_vault_access on balance_vault.vaults as restrictive
  for all to authenticated using(false) with check(false);
create policy no_direct_vault_device_access on balance_vault.devices as restrictive
  for all to authenticated using(false) with check(false);

create function balance_vault.dispatch(action text, payload jsonb default '{}'::jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  w uuid;
  d balance_private.devices%rowtype;
  v balance_vault.vaults%rowtype;
  vd balance_vault.devices%rowtype;
  allowed text[];
  h text;
  nm text;
  expected_revision bigint;
  expected_key_epoch bigint;
  authorized boolean;
  result jsonb;
begin
  if me is null then raise exception 'Authentication required' using errcode='42501'; end if;
  if payload is null or pg_catalog.jsonb_typeof(payload) is distinct from 'object'
     or pg_catalog.octet_length(payload::text)>1400000 then
    raise exception 'Invalid vault request' using errcode='22023';
  end if;
  allowed := case action
    when 'create' then array['auth_hash','envelope']
    when 'join' then array['code','name']
    when 'push' then array['expected','expected_epoch','envelope']
    when 'rotate' then array['code','expected','expected_epoch','auth_hash','envelope']
    when 'info' then array[]::text[]
    when 'pull' then array[]::text[]
    when 'devices' then array[]::text[]
    else null end;
  if allowed is null or not (payload ?& allowed)
     or exists(select 1 from pg_catalog.jsonb_object_keys(payload) as k where not (k = any(allowed))) then
    raise exception 'Invalid vault request' using errcode='22023';
  end if;

  -- Same per-identity lock and ordinary-workspace lock order as owner sync.
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(me::text,0));
  select * into d from balance_private.devices where uid=me;
  if d.uid is not null and d.revoked_at is not null then
    raise exception 'Device revoked' using errcode='42501';
  end if;

  if action='join' then
    if pg_catalog.jsonb_typeof(payload->'code') is distinct from 'string'
       or coalesce(payload->>'code','') !~ '^[0-9a-f]{64}$' then
      raise exception 'Invalid Balance key' using errcode='42501';
    end if;
    if pg_catalog.jsonb_typeof(payload->'name') is distinct from 'string' then
      raise exception 'Invalid device name' using errcode='22023';
    end if;
    nm := pg_catalog.btrim(payload->>'name');
    if pg_catalog.length(nm) not between 1 and 80 then
      raise exception 'Invalid device name' using errcode='22023';
    end if;
    h := pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(payload->>'code','UTF8')),'hex');
    select workspace_id into w from balance_vault.vaults where auth_hash=h;
    if w is null or (d.uid is not null and d.workspace_id<>w) then
      raise exception 'Invalid Balance key or workspace' using errcode='42501';
    end if;
    perform 1 from balance_private.workspaces where id=w for update;
    select * into v from balance_vault.vaults where workspace_id=w for update;
    if v.workspace_id is null or v.auth_hash is distinct from h then
      raise exception 'Invalid Balance key' using errcode='42501';
    end if;
    if d.uid is null then
      insert into balance_private.devices(uid,workspace_id,name) values(me,w,nm);
    elsif not exists(select 1 from balance_private.devices where uid=me and workspace_id=w and revoked_at is null) then
      raise exception 'Device revoked' using errcode='42501';
    end if;
    -- A current key may re-enroll a private-only revoked device; an ordinary revoked
    -- identity was rejected above. Old keys never reactivate grants after rotation.
    insert into balance_vault.devices(uid,workspace_id,key_epoch) values(me,w,v.key_epoch)
      on conflict(uid) do update set key_epoch=excluded.key_epoch, revoked_at=null, last_seen=now()
      where balance_vault.devices.workspace_id=excluded.workspace_id;
    update balance_private.devices set last_seen=now() where uid=me;
    return pg_catalog.jsonb_build_object('workspace',w,'device',me,'revision',v.revision,
      'key_epoch',v.key_epoch,'envelope',v.envelope,'updated_at',v.updated_at);
  end if;

  if d.uid is null then raise exception 'Owner device required' using errcode='42501'; end if;
  w := d.workspace_id;
  perform 1 from balance_private.workspaces where id=w for update;
  if not exists(select 1 from balance_private.devices where uid=me and workspace_id=w and revoked_at is null) then
    raise exception 'Device revoked' using errcode='42501';
  end if;
  select * into v from balance_vault.vaults where workspace_id=w for update;
  select * into vd from balance_vault.devices where uid=me and workspace_id=w;
  authorized := coalesce(v.workspace_id is not null and vd.uid is not null
    and vd.revoked_at is null and vd.key_epoch=v.key_epoch,false);

  if action='info' then
    -- Ordinary membership reveals only whether setup/enrollment is needed.
    -- Never disclose ciphertext, revision, epoch, or private-device names here.
    return pg_catalog.jsonb_build_object('workspace',w,'device',me,
      'exists',v.workspace_id is not null,'authorized',authorized);
  end if;

  if action='create' then
    if v.workspace_id is not null then raise exception 'A private vault already exists' using errcode='23505'; end if;
    if pg_catalog.jsonb_typeof(payload->'auth_hash') is distinct from 'string'
       or coalesce(payload->>'auth_hash','') !~ '^[0-9a-f]{64}$'
       or balance_vault.valid_envelope(payload->'envelope') is not true then
      raise exception 'Invalid encrypted vault' using errcode='22023';
    end if;
    insert into balance_vault.vaults(workspace_id,auth_hash,envelope)
      values(w,payload->>'auth_hash',payload->'envelope') returning * into v;
    insert into balance_vault.devices(uid,workspace_id,key_epoch) values(me,w,v.key_epoch);
    return pg_catalog.jsonb_build_object('workspace',w,'device',me,'revision',v.revision,
      'key_epoch',v.key_epoch,'envelope',v.envelope,'updated_at',v.updated_at);
  end if;

  if not authorized then raise exception 'Private device enrollment required' using errcode='42501'; end if;
  update balance_vault.devices set last_seen=now() where uid=me;
  if action='pull' then
    return pg_catalog.jsonb_build_object('workspace',w,'device',me,'revision',v.revision,
      'key_epoch',v.key_epoch,'envelope',v.envelope,'updated_at',v.updated_at);
  end if;
  if action='devices' then
    select coalesce(pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
      'id',p.uid,'name',p.name,'current',p.uid=me,'created_at',p.created_at,
      'revoked_at',coalesce(p.revoked_at,private_device.revoked_at),
      'active',p.revoked_at is null and private_device.revoked_at is null and private_device.key_epoch=v.key_epoch)
      order by p.created_at),'[]'::jsonb) into result
      from balance_vault.devices as private_device
      join balance_private.devices as p on p.uid=private_device.uid and p.workspace_id=w
      where private_device.workspace_id=w;
    return pg_catalog.jsonb_build_object('devices',result,'key_epoch',v.key_epoch);
  end if;

  if pg_catalog.jsonb_typeof(payload->'expected') is distinct from 'number'
     or coalesce(payload->>'expected','') !~ '^[0-9]{1,16}$'
     or pg_catalog.jsonb_typeof(payload->'expected_epoch') is distinct from 'number'
     or coalesce(payload->>'expected_epoch','') !~ '^[0-9]{1,16}$' then
    raise exception 'Invalid vault revision' using errcode='22023';
  end if;
  expected_revision := (payload->>'expected')::bigint;
  expected_key_epoch := (payload->>'expected_epoch')::bigint;
  if expected_revision not between 1 and 9007199254740991 or expected_key_epoch not between 1 and 9007199254740991 then
    raise exception 'Invalid vault revision' using errcode='22023';
  end if;
  if expected_revision<>v.revision or expected_key_epoch<>v.key_epoch then
    return pg_catalog.jsonb_build_object('conflict',true,'workspace',w,'device',me,
      'revision',v.revision,'key_epoch',v.key_epoch,'envelope',v.envelope,'updated_at',v.updated_at);
  end if;
  if balance_vault.valid_envelope(payload->'envelope') is not true then
    raise exception 'Invalid encrypted vault' using errcode='22023';
  end if;

  if action='rotate' then
    if pg_catalog.jsonb_typeof(payload->'code') is distinct from 'string'
       or coalesce(payload->>'code','') !~ '^[0-9a-f]{64}$'
       or pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(payload->>'code','UTF8')),'hex')<>v.auth_hash then
      raise exception 'Current Balance key required' using errcode='42501';
    end if;
    if pg_catalog.jsonb_typeof(payload->'auth_hash') is distinct from 'string'
       or coalesce(payload->>'auth_hash','') !~ '^[0-9a-f]{64}$'
       or payload->>'auth_hash'=v.auth_hash or payload->'envelope'=v.envelope then
      raise exception 'A new Balance key and encrypted copy are required' using errcode='22023';
    end if;
    update balance_vault.vaults set auth_hash=payload->>'auth_hash',envelope=payload->'envelope',
      revision=revision+1,key_epoch=key_epoch+1,updated_at=now() where workspace_id=w returning * into v;
    update balance_vault.devices set revoked_at=now() where workspace_id=w and uid<>me and revoked_at is null;
    update balance_vault.devices set key_epoch=v.key_epoch,last_seen=now() where uid=me;
  else
    update balance_vault.vaults set envelope=payload->'envelope',revision=revision+1,updated_at=now()
      where workspace_id=w returning * into v;
  end if;
  return pg_catalog.jsonb_build_object('conflict',false,'workspace',w,'device',me,
    'revision',v.revision,'key_epoch',v.key_epoch,'envelope',v.envelope,'updated_at',v.updated_at);
end $$;
revoke all on function balance_vault.dispatch(text,jsonb) from public, anon, authenticated;
grant execute on function balance_vault.dispatch(text,jsonb) to authenticated;

create function public.balance_vault_rpc(action text, payload jsonb default '{}'::jsonb)
returns jsonb language sql security invoker set search_path = '' as $$
  select balance_vault.dispatch(action,payload);
$$;
revoke all on function public.balance_vault_rpc(text,jsonb) from public, anon, authenticated;
grant execute on function public.balance_vault_rpc(text,jsonb) to authenticated;
notify pgrst, 'reload schema';
