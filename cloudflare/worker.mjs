const planets = ['mercury', 'venus', 'moon', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune'];
const dates = ['2127-01-23', '2127-01-24'];
const fields = 'number, id, username, avatarId, visitDate, region, planetId, slotId, createdAt, message, revision';

function json(value, status = 200) {
  return Response.json(value, { status, headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } });
}
function publicRecord(row) {
  if (!row) return null;
  const { number, revision, ...record } = row;
  return { ...record, ticketId: 'SL-' + String(number).padStart(4, '0') };
}
async function ownerHash(clientId) {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(clientId));
  return Array.from(new Uint8Array(bytes), b => b.toString(16).padStart(2, '0')).join('');
}
async function readBody(request) {
  if (!request.headers.get('Content-Type')?.startsWith('application/json')) throw Error('invalid');
  const reader = request.body?.getReader();
  if (!reader) throw Error('invalid');
  const chunks = [];
  let size = 0;
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > 8192) { await reader.cancel(); throw Error('invalid'); }
    chunks.push(value);
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.length; }
  const data = JSON.parse(new TextDecoder().decode(bytes));
  if (!data || Array.isArray(data) || typeof data !== 'object') throw Error('invalid');
  if (typeof data.clientId !== 'string' || !/^[a-zA-Z0-9-]{20,80}$/.test(data.clientId)) throw Error('invalid');
  return data;
}
const validText = (value, max, required = false) => typeof value === 'string' && value.length <= max && (!required || value.trim().length > 0);

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (!url.pathname.startsWith('/api/')) return env.ASSETS.fetch(request);
    if (!env.DB) return json({ error: '準備中です。しばらくしてからお試しください。' }, 503);
    try {
      if (url.pathname === '/api/state' && request.method === 'GET') {
        const since = Number(url.searchParams.get('since') || 0);
        if (!Number.isSafeInteger(since) || since < 0) return json({ error: 'Invalid cursor' }, 400);
        const { results } = await env.DB.prepare(`SELECT ${fields} FROM checkins WHERE revision > ? ORDER BY revision`).bind(since).all();
        return json({ service: 'space-line', partial: since > 0, cursor: results.at(-1)?.revision ?? since, records: results.map(publicRecord) });
      }
      if (!['/api/checkin', '/api/message', '/api/session'].includes(url.pathname)) return json({ error: 'Not found' }, 404);
      if (request.method !== 'POST') return json({ error: 'Method not allowed' }, 405);
      const origin = request.headers.get('Origin');
      if (origin && origin !== url.origin) return json({ error: 'Forbidden' }, 403);
      let data;
      try { data = await readBody(request); }
      catch { return json({ error: '入力内容を確認してください。' }, 400); }
      const hash = await ownerHash(data.clientId);
      const findOwn = () => env.DB.prepare(`SELECT ${fields} FROM checkins WHERE clientHash = ?`).bind(hash).first();
      if (url.pathname === '/api/session') return json({ record: publicRecord(await findOwn()) });
      if (url.pathname === '/api/message') {
        if (!validText(data.id, 80, true) || !validText(data.message, 60)) return json({ error: 'メッセージは60文字以内で入力してください。' }, 400);
        const result = await env.DB.prepare('UPDATE checkins SET message = ? WHERE id = ? AND clientHash = ?').bind(data.message.trim(), data.id, hash).run();
        if (!result.meta.changes) return json({ error: '自分の記録だけ変更できます。' }, 403);
        return json(publicRecord(await findOwn()));
      }
      const slotNumber = Number(typeof data.slotId === 'string' ? data.slotId.split('-')[1] : NaN);
      if (!validText(data.username, 40, true) || !validText(data.region ?? '', 30) || !dates.includes(data.visitDate) ||
          !Number.isInteger(data.avatarId) || data.avatarId < 42 || data.avatarId > 57 || !planets.includes(data.planetId) ||
          !Number.isInteger(slotNumber) || slotNumber < 1 || slotNumber > 128 || data.slotId !== `${data.planetId}-${String(slotNumber).padStart(2, '0')}`) {
        return json({ error: '入力内容を確認してください。' }, 400);
      }
      // UNIQUE 制約で、同時アクセス時も一人一件・一地点一件を守る。
      const result = await env.DB.prepare(`INSERT OR IGNORE INTO checkins
        (id, clientHash, username, avatarId, visitDate, region, planetId, slotId, createdAt)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`).bind(
          crypto.randomUUID(), hash, data.username.trim(), data.avatarId, data.visitDate,
          (data.region ?? '').trim(), data.planetId, data.slotId, new Date().toISOString()
        ).run();
      const record = await findOwn();
      if (!record) return json({ error: 'この地点は選ばれました。別の地点を選んでください。' }, 409);
      return json(publicRecord(record), result.meta.changes ? 201 : 200);
    } catch (error) {
      console.error('Check-in service failed', error.message);
      return json({ error: '接続できませんでした。時間をおいて再試行してください。' }, 503);
    }
  },
};
