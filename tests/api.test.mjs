import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import worker from '../cloudflare/worker.mjs';
function setup() {
  const sqlite = new DatabaseSync(':memory:');
  sqlite.exec(readFileSync(new URL('../cloudflare/schema.sql', import.meta.url), 'utf8'));
  const DB = { prepare(sql) {
    let args = [];
    return { bind(...values) { args = values; return this; },
      async all() { return { results: sqlite.prepare(sql).all(...args) }; },
      async first() { return sqlite.prepare(sql).get(...args) ?? null; },
      async run() { return { meta: sqlite.prepare(sql).run(...args) }; }
    };
  } };
  return async (path, body, origin) => {
    const response = await worker.fetch(new Request('https://example.com/api/' + path, body === undefined ? {} : {
      method: 'POST', headers: { 'Content-Type': 'application/json', ...(origin ? { Origin: origin } : {}) }, body: JSON.stringify(body)
    }), { DB });
    return { status: response.status, data: await response.json() };
  };
}
const person = { clientId: '12345678-1234-1234-1234-123456789012', username: 'キョウ', avatarId: 42, visitDate: '2127-01-23', region: '東京', planetId: 'moon', slotId: 'moon-01' };
test('shared state, idempotency, conflicts, ownership and incremental messages', async () => {
  const api = setup();
  assert.deepEqual((await api('state')).data.records, []);
  const [one, duplicate] = await Promise.all([api('checkin', person), api('checkin', person)]);
  assert.equal(one.data.id, duplicate.data.id);
  assert.equal((await api('checkin', { ...person, clientId: 'another-client-1234567890' })).status, 409);
  const state = (await api('state')).data;
  assert.equal(state.records.length, 1);
  assert.equal('clientHash' in state.records[0], false);
  assert.equal('clientId' in state.records[0], false);
  assert.equal((await api('session', { clientId: person.clientId })).data.record.id, one.data.id);
  assert.equal((await api('message', { clientId: 'another-client-1234567890', id: one.data.id, message: 'x' })).status, 403);
  assert.equal((await api('message', { clientId: person.clientId, id: one.data.id, message: '月まで来た！' })).status, 200);
  const delta = (await api('state?since=' + state.cursor)).data;
  assert.equal(delta.records[0].message, '月まで来た！');
  assert.ok(delta.cursor > state.cursor);
  assert.deepEqual((await api('state?since=' + delta.cursor)).data.records, []);
});
test('invalid requests never create records', async () => {
  const api = setup();
  for (const body of [null, [], {}, {...person, username: ''}, {...person, slotId: 3}, {...person, slotId: 'moon-129'}, {...person, avatarId: 1}, {...person, visitDate: '2127-01-25'}]) {
    assert.equal((await api('checkin', body)).status, 400);
  }
  assert.equal((await api('checkin', person, 'https://other.example')).status, 403);
  assert.equal((await api('message', {...person, message: 'a'.repeat(8193)})).status, 400);
  assert.deepEqual((await api('state')).data.records, []);
});
