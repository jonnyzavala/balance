'use strict';
// Optional isolated PostgreSQL runner; does not connect to Supabase or read app data.
// Install @electric-sql/pglite@0.6.3 outside the app, then set BALANCE_PGLITE_MODULE
// to its absolute module directory and run: node tests/run-vault-database.cjs
const {readFileSync} = require('node:fs');
const {resolve} = require('node:path');
const {PGlite} = require(process.env.BALANCE_PGLITE_MODULE || '@electric-sql/pglite');

(async () => {
  const db = new PGlite();
  try {
    await db.exec(`create role anon; create role authenticated; create schema auth;
      create function auth.uid() returns uuid language sql stable as $$
        select coalesce(nullif(current_setting('request.jwt.claim.sub',true),''),
          (nullif(current_setting('request.jwt.claims',true),'')::jsonb ->> 'sub'))::uuid
      $$; grant usage on schema auth to anon, authenticated;`);
    for (const file of ['database/balance_private_device_sync.sql',
      'database/balance_reusable_owner_recovery_key.sql',
      'database/balance_encrypted_owner_vault.sql']) {
      await db.exec(readFileSync(resolve(__dirname,'..',file),'utf8'));
    }
    const result = await db.exec(readFileSync(resolve(__dirname,'vault-database.sql'),'utf8'));
    const summary = result.flatMap(part => part.rows || []).find(row => row.vault_database_checks);
    if (!summary) throw new Error('SQL fixture did not return its verification summary');
    console.log(JSON.stringify(summary));
    const persisted = await db.query('select (select count(*) from balance_private.workspaces) as ordinary_workspaces, (select count(*) from balance_vault.vaults) as private_vaults');
    if (Number(persisted.rows[0].ordinary_workspaces) || Number(persisted.rows[0].private_vaults)) {
      throw new Error('Synthetic SQL fixtures did not roll back');
    }
    console.log('Synthetic workspaces and vaults rolled back.');
  } finally { await db.close(); }
})().catch(error => {
  console.error(error.message);
  if (error.where) console.error(error.where);
  process.exitCode = 1;
});
