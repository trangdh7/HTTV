import { randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import type { TestContext } from 'node:test';
import { connect, execute, Query } from '../src/database';

export async function testDatabase(t: TestContext) {
  process.env.JWT_SECRET = randomBytes(32).toString('hex');
  const pool = await connect('tempdb');
  const tx = pool.transaction();
  await tx.begin();
  t.after(async () => { await tx.rollback().catch(() => {}); await pool.close(); });
  const schema = 'tvtest_' + randomBytes(8).toString('hex');
  await tx.request().batch('CREATE SCHEMA ' + schema);
  const script = readFileSync('db/schema.sql', 'utf8').split('BEGIN TRANSACTION;')[1].split('COMMIT;')[0];
  const scope = (sql: string) => sql.replaceAll('dbo.', schema + '.');
  await tx.request().batch(scope(script));
  // Một transaction SQL chỉ nhận một request tại một thời điểm.
  let queue = Promise.resolve();
  const db:Query = (sql,params)=>{
    const result = queue.then(()=>execute(tx.request(),scope(sql),params));
    queue = result.then(()=>{},()=>{});
    return result;
  };
  return db;
}
