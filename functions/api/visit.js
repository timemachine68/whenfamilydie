// ตัวนับผู้เข้าชม: เก็บแค่ "วันที่ + จำนวน" ไม่เก็บ IP ชื่อ หรือข้อมูลที่กรอกในเว็บ
// ต้องผูกฐานข้อมูล D1 ในหน้า Cloudflare โดยตั้งชื่อตัวแปรว่า DB
const json = (data, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  });

const thaiDay = () => new Date(Date.now() + 7 * 3600 * 1000).toISOString().slice(0, 10);

export async function onRequest({ request, env }) {
  if (!env.DB) return json({ error: 'no-db' }, 503);
  const method = request.method;
  if (method !== 'GET' && method !== 'POST') return json({ error: 'method' }, 405);
  if (method === 'POST' && request.headers.get('origin') !== new URL(request.url).origin)
    return json({ error: 'origin' }, 403);
  try {
    const day = thaiDay();
    await env.DB.prepare('CREATE TABLE IF NOT EXISTS visits (day TEXT PRIMARY KEY, n INTEGER NOT NULL)').run();
    if (method === 'POST')
      await env.DB.prepare('INSERT INTO visits (day, n) VALUES (?, 1) ON CONFLICT(day) DO UPDATE SET n = n + 1').bind(day).run();
    const row = await env.DB
      .prepare('SELECT COALESCE(SUM(n), 0) AS total, COALESCE(SUM(CASE WHEN day = ? THEN n END), 0) AS today FROM visits')
      .bind(day).first();
    return json({ day, today: row.today, total: row.total });
  } catch (e) {
    return json({ error: 'db' }, 500);
  }
}
