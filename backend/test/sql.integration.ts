import test from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { readFileSync, unlinkSync } from 'node:fs';
import { basename, join } from 'node:path';
import { AddressInfo } from 'node:net';
import { connect, execute, Query } from '../src/database';
import { createApp } from '../src/app';

test('SQL Server | auth, users, catalog, uploads', async t => {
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
  const db: Query = async (sql, params) => {
    try { return await execute(tx.request(), scope(sql), params); }
    catch (err) { console.error(err); throw err; }
  };
  const server = createApp(undefined, db).listen(0, '127.0.0.1');
  t.after(() => { server.closeAllConnections(); server.close(); });
  await new Promise(resolve => server.once('listening', resolve));
  const base = 'http://127.0.0.1:' + (server.address() as AddressInfo).port + '/api';
  let token = '';
  async function send(method: string, path: string, status: number, body?: unknown) {
    const res = await fetch(base + path, {
      method, headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
      body: JSON.stringify(body),
    });
    const text = await res.text();
    assert.equal(res.status, status, method + ' ' + path + ' ' + res.status);
    return text && JSON.parse(text);
  }
  assert.equal((await send('GET', '/channels', 200)).length, 5);
  assert.equal((await send('GET', '/videos', 200)).length, 6);
  const login = { email: 'api@example.com', password: 'newPassword123' };
  const session = await send('POST', '/auth/register', 201, { ...login, name: 'Nguyễn Hà' });
  token = session.accessToken;
  assert.equal((await send('GET', '/users/me', 200)).name, 'Nguyễn Hà');
  assert.equal((await send('PUT', '/users/me', 200, { name: 'Hà', phone: '0123456789' })).name, 'Hà');
  await send('GET', '/users', 403);
  await send('POST', '/categories', 403, {});
  const refresh = { refreshToken: session.refreshToken };
  token = (await send('POST', '/auth/refresh', 200, refresh)).accessToken;
  await send('POST', '/auth/refresh', 401, refresh);
  await db("UPDATE dbo.users SET role='admin'");
  const second = await send('POST', '/auth/register', 201, { ...login, name: 'Test', email: 'second@example.com' });
  await send('PATCH', '/users/' + second.user.id, 200, { role: 'customer', isActive: false });
  const adminToken = token;
  token = second.accessToken;
  await send('GET', '/users/me', 401);
  token = adminToken;
  const file = new FormData();
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=', 'base64');
  file.append('file', new Blob([png]), 'test.png');
  const uploaded = await fetch(base + '/uploads', { method: 'POST', headers: { Authorization: 'Bearer ' + token }, body: file });
  assert.equal(uploaded.status, 201);
  const { url } = await uploaded.json();
  assert.match(url, /^\/api\/uploads\/[a-f0-9-]+\.png$/);
  t.after(() => unlinkSync(join('uploads', basename(url))));
  const downloaded = await fetch(new URL(url, base));
  assert.deepEqual(Buffer.from(await downloaded.arrayBuffer()), png);
  assert.equal((await send('GET', '/channels?all=true', 200)).length, 6);
  const cat = await send('POST', '/categories', 201, { code: 'custom', name: 'Tin tức', kind: 'both' });
  const media = { categoryId: Number(cat.id), source: 'MP4' };
  const channel = await send('POST', '/channels', 201, { ...media, name: 'Kênh' });
  await send('PUT', '/categories/' + cat.id, 200, { code: 'custom', name: 'Tin mới', kind: 'both' });
  await send('PUT', '/channels/' + channel.id, 200, { ...media, name: 'Kênh mới', visible: false });
  await send('GET', '/channels/' + channel.id, 404);
  const video = await send('POST', '/videos', 201, { ...media, title: 'Video' });
  await send('GET', '/videos/' + video.id, 404);
  const scheduled = await send('PUT', '/videos/' + video.id, 200, { ...media, title: 'Tin', status: 'scheduled', scheduledAt: '2027-01-10T19:00:00+07:00' });
  assert.equal(scheduled.scheduledAt, '2027-01-10T12:00:00.000Z');
  await send('PUT', '/videos/' + video.id, 200, { ...media, title: 'Tin', status: 'published' });
  assert.equal((await send('GET', '/videos?categoryId=' + cat.id, 200))[0].title, 'Tin');
  for (const [table, id] of [['videos', video.id], ['channels', channel.id], ['categories', cat.id]]) {
    await send('DELETE', '/' + table + '/' + id, 204);
  }
  await send('POST', '/auth/logout', 204);
  await send('GET', '/users/me', 401);
  token = (await send('POST', '/auth/login', 200, login)).accessToken;
  await send('PUT', '/users/me/password', 204, { currentPassword: login.password, newPassword: 'OtherPassword1' });
  await send('GET', '/users/me', 401);
});
