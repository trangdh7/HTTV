import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { Server } from 'node:http';
import { AddressInfo } from 'node:net';
import { createApp } from '../src/app';

let server: Server;
let base: string;

before(() => {
  server = createApp().listen(0);
  base = `http://localhost:${(server.address() as AddressInfo).port}/api`;
});
after(() => void server.close());

const send = (method: string, path: string, body?: unknown) =>
  fetch(base + path, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });

const show = { title: 'Thử nghiệm', genre: 'Drama', description: '', year: 2026, rating: 5 };

test('CRUD chương trình', async () => {
  const created = await send('POST', '/shows', show);
  assert.equal(created.status, 201);
  const { id } = (await created.json()) as { id: number };

  const updated = await send('PUT', `/shows/${id}`, { ...show, rating: 9 });
  assert.equal(((await updated.json()) as { rating: number }).rating, 9);

  assert.equal((await send('DELETE', `/shows/${id}`)).status, 204);
  assert.equal((await send('GET', `/shows/${id}`)).status, 404);
});

test('từ chối dữ liệu sai', async () => {
  assert.equal((await send('POST', '/shows', { title: '' })).status, 400);
});

test('tìm kiếm và lọc', async () => {
  const res = await send('GET', `/shows?q=${encodeURIComponent('bếp')}`);
  assert.equal(((await res.json()) as unknown[]).length, 1);
});
