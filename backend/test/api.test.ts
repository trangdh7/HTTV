import { test } from 'node:test';
import assert from 'node:assert/strict';
import { AddressInfo } from 'node:net';
import { createApp } from '../src/app';
import { ApiError } from '../src/database';

test('Swagger và kiểm tra đầu vào hoạt động khi chưa có SQL Server', async t => {
  const server = createApp(undefined, async () => { throw new ApiError(503, 'Offline'); }).listen(0);
  t.after(() => { server.closeAllConnections(); server.close(); });
  const base = 'http://localhost:' + (server.address() as AddressInfo).port + '/api';
  assert.equal((await fetch(base + '/docs/')).status, 200);
  const docs = await (await fetch(base + '/openapi.json')).json();
  assert.ok(docs.paths['/auth/login'].post);
  assert.ok(docs.paths['/videos/{id}'].put);
  assert.equal((await fetch(base + '/videos')).status, 503);
  assert.equal((await fetch(base + '/videos?all=true')).status, 401);
  for (const path of ['/uploads', '/categories', '/videos', '/channels']) {
    assert.equal((await fetch(base + path, { method: 'POST' })).status, 401);
  }
  const res = await fetch(base + '/auth/register', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'test@example.com', name: 'Test', password: 'PassTest123', role: 'admin' }),
  });
  assert.equal(res.status, 400);
});
