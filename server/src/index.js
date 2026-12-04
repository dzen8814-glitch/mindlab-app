// MindLab — сервер напоминаний для Telegram Mini App.
// Cloudflare Worker. Привязки (wrangler.toml): DB (D1), секрет BOT_TOKEN (задаётся в панели Cloudflare).
//
// 1) POST /api/reminders — приложение присылает расписание человека.
//    Подпись initData проверяется токеном бота, поэтому записать напоминания можно только себе.
//    kind: "daily" — ежедневные (h:m в часовом поясе человека), "stock" — разовые (at, ISO-время).
// 2) Раз в минуту (cron) сервер находит, кому пора, и шлёт сообщение от бота
//    с кнопкой «Открыть MindLab», которая открывает нужный экран приложения.

const APP_URL = 'https://dzen8814-glitch.github.io/mindlab-app/';
const ALLOWED_ORIGIN = 'https://dzen8814-glitch.github.io';
const MAX_ITEMS = 30;
const INIT_MAX_AGE = 2 * 24 * 3600; // подпись запуска действует двое суток

const SCHEMA = `CREATE TABLE IF NOT EXISTS rem (
  user_id INTEGER NOT NULL, kind TEXT NOT NULL, rid INTEGER NOT NULL,
  tz TEXT, h INTEGER, m INTEGER, at INTEGER,
  title TEXT, body TEXT, go TEXT, last_sent INTEGER DEFAULT 0,
  PRIMARY KEY (user_id, kind, rid))`;

const SCHEMA_DIAG = `CREATE TABLE IF NOT EXISTS diag (
  user_id INTEGER PRIMARY KEY, platform TEXT, version TEXT, home TEXT, build TEXT, at INTEGER)`;

// Вопросы Платону: все, что человек написал сам (kind 'ask', в ans — как Платон ответил: 'ai', 'miss'
// или 't:<тема базы>'), и где человек нажал «не то» ('wrong'). Старые записи 'miss' — от прежней версии.
// Только после согласия на статистику. Без user_id и имени. Хранятся 90 дней, потом удаляются по cron.
const SCHEMA_Q = `CREATE TABLE IF NOT EXISTS q (
  id INTEGER PRIMARY KEY AUTOINCREMENT, at INTEGER NOT NULL, day TEXT, mode TEXT, kind TEXT, q TEXT)`;
const Q_KEEP_DAYS = 90;
const Q_MAX_PER_CALL = 10;

let schemaReady = false;
async function ensureSchema(env) {
  if (schemaReady) return;
  await env.DB.batch([env.DB.prepare(SCHEMA), env.DB.prepare(SCHEMA_DIAG), env.DB.prepare(SCHEMA_Q)]);
  // столбец ans добавлен позже; если он уже есть, ALTER падает — это нормально
  try { await env.DB.prepare('ALTER TABLE q ADD COLUMN ans TEXT').run(); } catch (e) {}
  schemaReady = true;
}

// Техническая отметка: какая платформа и версия Телеграма у человека и что Телеграм ответил про ярлык.
// Нужна, чтобы чинить проблемы, не дёргая людей вопросами. Ничего личного не хранит.
async function saveDiag(req, env) {
  let body;
  try { body = await req.json(); } catch (e) { return json({ ok: false }, 400); }
  const user = await checkInitData(body.initData, env.BOT_TOKEN);
  if (!user || !user.id) return json({ ok: false, reason: 'auth' }, 403);
  await ensureSchema(env);
  await env.DB.prepare('INSERT OR REPLACE INTO diag (user_id, platform, version, home, build, at) VALUES (?,?,?,?,?,?)')
    .bind(user.id, clip(body.platform, 20), clip(body.version, 10), clip(body.home, 20), clip(body.build, 30), Date.now()).run();
  return json({ ok: true });
}

async function saveQuestions(req, env) {
  let body;
  try { body = await req.json(); } catch (e) { return json({ ok: false }, 400); }
  // подпись проверяем только против мусора со стороны; кто спросил, не сохраняем
  const user = await checkInitData(body.initData, env.BOT_TOKEN);
  if (!user || !user.id) return json({ ok: false, reason: 'auth' }, 403);
  const items = Array.isArray(body.items) ? body.items.slice(0, Q_MAX_PER_CALL) : [];
  const mode = ['Биохакер', 'Помощник'].includes(body.mode) ? body.mode : 'не выбран';
  await ensureSchema(env);
  const now = Date.now(), day = new Date(now + 3 * 3600 * 1000).toISOString().slice(0, 10); // день по Москве
  const stmts = items
    .map((x) => ({
      q: clip(x && x.q, 200).trim(),
      kind: x && ['wrong', 'ask'].includes(x.kind) ? x.kind : 'miss',
      ans: x && x.kind === 'ask' ? clip(x.a, 90).trim() || null : null,
    }))
    .filter((x) => x.q)
    .map((x) => env.DB.prepare('INSERT INTO q (at, day, mode, kind, q, ans) VALUES (?,?,?,?,?,?)').bind(now, day, mode, x.kind, x.q, x.ans));
  if (stmts.length) await env.DB.batch(stmts);
  return json({ ok: true, saved: stmts.length });
}

// Список вопросов для дашборда статистики. Доступ только с токеном Яндекса, у которого есть доступ
// к счётчику Метрики приложения: сервер спрашивает у Метрики, видит ли этот токен счётчик.
const METRIKA_COUNTER = 114839246;
async function listQuestions(req, env) {
  const auth = req.headers.get('Authorization') || '';
  if (!/^OAuth [A-Za-z0-9_.-]{20,}$/.test(auth)) return json({ ok: false, reason: 'auth' }, 401);
  const chk = await fetch(`https://api-metrika.yandex.net/management/v1/counter/${METRIKA_COUNTER}`, { headers: { Authorization: auth } });
  if (chk.status !== 200) return json({ ok: false, reason: 'auth' }, 403);
  await ensureSchema(env);
  const { results } = await env.DB.prepare('SELECT day, mode, kind, q, ans FROM q ORDER BY at DESC LIMIT 2000').all();
  return json({ ok: true, rows: results || [] });
}

const cors = {
  'Access-Control-Allow-Origin': ALLOWED_ORIGIN,
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Access-Control-Max-Age': '86400',
};
const json = (obj, status = 200) =>
  new Response(JSON.stringify(obj), { status, headers: { 'Content-Type': 'application/json', ...cors } });

// ——— проверка подписи Telegram (https://core.telegram.org/bots/webapps#validating-data-received-via-the-mini-app) ———
async function hmac(keyBytes, data) {
  const key = await crypto.subtle.importKey('raw', keyBytes, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(data)));
}
export async function checkInitData(initData, token, nowSec = Date.now() / 1000) {
  if (!initData || !token) return null;
  const p = new URLSearchParams(initData);
  const hash = p.get('hash');
  if (!hash) return null;
  p.delete('hash');
  const dcs = [...p.entries()].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)).map(([k, v]) => k + '=' + v).join('\n');
  const secret = await hmac(new TextEncoder().encode('WebAppData'), token);
  const sig = await hmac(secret, dcs);
  const hex = [...sig].map((b) => b.toString(16).padStart(2, '0')).join('');
  if (hex !== hash) return null;
  const auth = Number(p.get('auth_date') || 0);
  if (!auth || nowSec - auth > INIT_MAX_AGE) return null;
  try { return JSON.parse(p.get('user') || 'null'); } catch (e) { return null; }
}

function validTz(tz) {
  try { new Intl.DateTimeFormat('en-GB', { timeZone: tz }); return tz; } catch (e) { return 'UTC'; }
}
const clip = (s, n) => String(s == null ? '' : s).slice(0, n);
const int = (v, lo, hi) => { const n = Math.floor(Number(v)); return Number.isFinite(n) && n >= lo && n <= hi ? n : null; };
const safeGo = (g) => (/^[a-z0-9-]{1,40}$/.test(String(g || '')) ? g : 'sg-home');

async function saveReminders(req, env) {
  let body;
  try { body = await req.json(); } catch (e) { return json({ ok: false, reason: 'bad_json' }, 400); }
  const user = await checkInitData(body.initData, env.BOT_TOKEN);
  if (!user || !user.id) return json({ ok: false, reason: 'auth' }, 403);
  const kind = body.kind === 'stock' ? 'stock' : 'daily';
  const tz = validTz(body.tz || 'UTC');
  const list = Array.isArray(body.list) ? body.list.slice(0, MAX_ITEMS) : [];

  await ensureSchema(env);
  const stmts = [env.DB.prepare('DELETE FROM rem WHERE user_id = ? AND kind = ?').bind(user.id, kind)];
  for (const r of list) {
    const rid = int(r.id, 0, 100000);
    if (rid === null) continue;
    const title = clip(r.title, 120), text = clip(r.body, 600), go = safeGo(r.go);
    if (kind === 'daily') {
      const h = int(r.h, 0, 23), m = int(r.m, 0, 59);
      if (h === null || m === null) continue;
      stmts.push(env.DB.prepare('INSERT OR REPLACE INTO rem (user_id, kind, rid, tz, h, m, at, title, body, go, last_sent) VALUES (?,?,?,?,?,?,NULL,?,?,?,0)')
        .bind(user.id, kind, rid, tz, h, m, title, text, go));
    } else {
      const at = Date.parse(r.at);
      if (!Number.isFinite(at)) continue;
      stmts.push(env.DB.prepare('INSERT OR REPLACE INTO rem (user_id, kind, rid, tz, h, m, at, title, body, go, last_sent) VALUES (?,?,?,?,NULL,NULL,?,?,?,?,0)')
        .bind(user.id, kind, rid, tz, at, title, text, go));
    }
  }
  await env.DB.batch(stmts);
  return json({ ok: true, saved: stmts.length - 1 });
}

// ——— отправка ———
function localMinutes(tz, date) {
  const parts = new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(date);
  const h = Number(parts.find((x) => x.type === 'hour').value), m = Number(parts.find((x) => x.type === 'minute').value);
  return h * 60 + m;
}

async function sendMessage(env, chatId, r) {
  const text = r.body ? `${r.title}\n\n${r.body}` : r.title;
  const res = await fetch(`https://api.telegram.org/bot${env.BOT_TOKEN}/sendMessage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      chat_id: chatId,
      text: text || 'Напоминание MindLab',
      reply_markup: { inline_keyboard: [[{ text: 'Открыть MindLab', web_app: { url: APP_URL + '#' + (r.go || 'sg-home') } }]] },
    }),
  });
  return res.status;
}

// Что пора отправить в момент now (чистая функция — её проверяет тест).
export function due(rows, now) {
  const out = [];
  for (const r of rows) {
    if (r.kind === 'daily') {
      const diff = (localMinutes(validTz(r.tz || 'UTC'), new Date(now)) - (r.h * 60 + r.m) + 1440) % 1440;
      // окно 3 минуты на случай задержки cron; не чаще раза в 3 часа
      if (diff <= 2 && now - (r.last_sent || 0) > 3 * 3600 * 1000) out.push(r);
    } else if (r.kind === 'stock') {
      if (r.at && r.at <= now && !r.last_sent) out.push(r);
    }
  }
  return out;
}

async function tick(env, now) {
  if (!env.BOT_TOKEN) return;
  await ensureSchema(env);
  if (new Date(now).getUTCMinutes() === 7) {
    await env.DB.prepare('DELETE FROM q WHERE at < ?').bind(now - Q_KEEP_DAYS * 24 * 3600 * 1000).run();
  }
  const { results } = await env.DB.prepare(
    "SELECT * FROM rem WHERE kind = 'daily' OR (kind = 'stock' AND at <= ? AND last_sent = 0)").bind(now).all();
  const toSend = due(results || [], now);
  const updates = [];
  for (const r of toSend) {
    const status = await sendMessage(env, r.user_id, r);
    if (status === 403) {
      // человек заблокировал бота или не разрешил ему писать — убираем его напоминания
      updates.push(env.DB.prepare('DELETE FROM rem WHERE user_id = ?').bind(r.user_id));
    } else if (r.kind === 'stock') {
      updates.push(env.DB.prepare('DELETE FROM rem WHERE user_id = ? AND kind = ? AND rid = ?').bind(r.user_id, r.kind, r.rid));
    } else {
      updates.push(env.DB.prepare('UPDATE rem SET last_sent = ? WHERE user_id = ? AND kind = ? AND rid = ?').bind(now, r.user_id, r.kind, r.rid));
    }
  }
  if (updates.length) await env.DB.batch(updates);
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    if (url.pathname === '/api/reminders' && req.method === 'POST') {
      try { return await saveReminders(req, env); } catch (e) { return json({ ok: false, reason: 'error' }, 500); }
    }
    if (url.pathname === '/api/diag' && req.method === 'POST') {
      try { return await saveDiag(req, env); } catch (e) { return json({ ok: false }, 500); }
    }
    if (url.pathname === '/api/q' && req.method === 'POST') {
      try { return await saveQuestions(req, env); } catch (e) { return json({ ok: false }, 500); }
    }
    if (url.pathname === '/api/qlist' && req.method === 'GET') {
      try { return await listQuestions(req, env); } catch (e) { return json({ ok: false }, 500); }
    }
    if (url.pathname === '/health') {
      return json({ ok: true, token: !!env.BOT_TOKEN, db: !!env.DB });
    }
    return new Response('MindLab bot server', { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
  },
  async scheduled(event, env, ctx) {
    ctx.waitUntil(tick(env, event.scheduledTime || Date.now()));
  },
};
