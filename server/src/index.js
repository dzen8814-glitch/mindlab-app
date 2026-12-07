// MindLab — сервер напоминаний для Telegram Mini App.
// Cloudflare Worker. Привязки (wrangler.toml): DB (D1), секрет BOT_TOKEN (задаётся в панели Cloudflare).
//
// 1) POST /api/reminders — приложение присылает расписание человека.
//    Подпись initData проверяется токеном бота, поэтому записать напоминания можно только себе.
//    kind: "daily" — ежедневные (h:m в часовом поясе человека), "stock" — разовые (at, ISO-время).
// 2) Раз в минуту (cron) сервер находит, кому пора, и шлёт сообщение от бота
//    с кнопкой «Открыть MindLab», которая открывает нужный экран приложения.
// 3) В напоминании о приёме (101–104) есть кнопка «✓ Принял». Нажатие приходит на /tg (вебхук бота),
//    отметка пишется в таблицу tk, сообщение меняется на «Отмечено» и короткую заметку Платона.
//    Приложение при открытии забирает новые отметки через POST /api/taken и дописывает их в ml-taken.

const APP_URL = 'https://dzen8814-glitch.github.io/mindlab-app/';
const ALLOWED_ORIGIN = 'https://dzen8814-glitch.github.io';
const MAX_ITEMS = 30;
const INIT_MAX_AGE = 2 * 24 * 3600; // подпись запуска действует двое суток

const SCHEMA = `CREATE TABLE IF NOT EXISTS rem (
  user_id INTEGER NOT NULL, kind TEXT NOT NULL, rid INTEGER NOT NULL,
  tz TEXT, h INTEGER, m INTEGER, at INTEGER,
  title TEXT, body TEXT, go TEXT, last_sent INTEGER DEFAULT 0,
  PRIMARY KEY (user_id, kind, rid))`;

// Отметки приёма, сделанные кнопкой в боте (slot: f утро, b завтрак, l обед, n вечер; day как в приложении: Y-M-D).
const SCHEMA_TK = `CREATE TABLE IF NOT EXISTS tk (
  user_id INTEGER NOT NULL, day TEXT NOT NULL, slot TEXT NOT NULL, hm TEXT, at INTEGER,
  PRIMARY KEY (user_id, day, slot))`;
// Дни, когда в приложении была хоть одна отметка приёма (только для подсчёта серии в заметке Платона).
const SCHEMA_TKD = `CREATE TABLE IF NOT EXISTS tkd (user_id INTEGER NOT NULL, day TEXT NOT NULL, PRIMARY KEY (user_id, day))`;
const TK_KEEP_DAYS = 40;
const SLOT_BY_RID = { 101: 'f', 102: 'b', 103: 'l', 104: 'n' };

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
let hookOk = null; // настроен ли вебхук бота на этот сервер (кнопка «Принял»)
async function ensureSchema(env) {
  if (schemaReady) return;
  await env.DB.batch([env.DB.prepare(SCHEMA), env.DB.prepare(SCHEMA_DIAG), env.DB.prepare(SCHEMA_Q),
    env.DB.prepare(SCHEMA_TK), env.DB.prepare(SCHEMA_TKD)]);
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

// День и время человека в его часовом поясе, в формате приложения: «2026-12-5» и «08:03».
export function localDay(tz, date) {
  const f = new Intl.DateTimeFormat('en-GB', { timeZone: validTz(tz || 'UTC'), year: 'numeric', month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(date);
  const g = (k) => f.find((x) => x.type === k).value;
  return { day: `${Number(g('year'))}-${Number(g('month'))}-${Number(g('day'))}`, hm: `${g('hour')}:${g('minute')}` };
}
const openBtn = (go) => ({ text: 'Открыть MindLab', web_app: { url: APP_URL + '#' + (go || 'sg-home') } });

async function tgApi(env, method, payload) {
  const res = await fetch(`https://api.telegram.org/bot${env.BOT_TOKEN}/${method}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload),
  });
  let j = null; try { j = await res.json(); } catch (e) {}
  return { status: res.status, j };
}

async function sendMessage(env, chatId, r, now = Date.now()) {
  const text = r.body ? `${r.title}\n\n${r.body}` : r.title;
  const rows = [];
  // кнопка «Принял» — только у напоминаний о приёме и только когда вебхук бота настроен на этот сервер
  if (SLOT_BY_RID[r.rid] && env.__hook) rows.push([{ text: '✓ Принял', callback_data: `tk:${r.rid}:${localDay(r.tz, new Date(now)).day}` }]);
  rows.push([openBtn(r.go)]);
  const res = await tgApi(env, 'sendMessage', { chat_id: chatId, text: text || 'Напоминание MindLab', reply_markup: { inline_keyboard: rows } });
  return res.status;
}

// ——— вебхук бота: нажатие «✓ Принял» ———
const HOOK_URL = 'https://mindlab-bot.dzen8814.workers.dev/tg';
async function hookSecret(token) {
  const h = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode('mindlab-hook:' + token)));
  return [...h].slice(0, 24).map((b) => b.toString(16).padStart(2, '0')).join('');
}
// Вебхук ставим только если у бота его нет совсем: чужой адрес не трогаем.
const HOOK_UPDATES = ['callback_query', 'channel_post', 'message'];

// Пост «Навигация» с кнопками. Админ канала пишет в канале /nav, бот удаляет команду и ставит пост.
// Работает только в каналах из списка: в чужом канале бот на /nav не отвечает.
const NAV = {
  '-1002505051957': {
    text: '<b>🧭 НАВИГАЦИЯ MINDLAB</b>\n\n<blockquote>📱 <b>Приложение MindLab</b>\nСхема приёма под твой стек, дневник, Платон и режим «Помощник». Прямо в Телеграме, качать ничего не надо.</blockquote>\n\n🧬 Прайс, чат, отзывы и база начинающих на кнопках ниже 👇',
    preview: 'https://teletype.media/@mind_project_2.0/NFOYu54H_U9',
    rows: [
      [{ text: '📱 Открыть приложение', url: 'https://t.me/mindlab_store_bot?startapp=tg_pin' }],
      [{ text: '🧬 Прайс', url: 'https://teletype.media/@mind_project_2.0/NFOYu54H_U9' }, { text: '🧬 Чат', url: 'https://t.me/+C8s6ChftXYIwODMy' }],
      [{ text: '🧬 Отзывы', url: 'https://t.me/+D-g_WI_vL6U1MDYy' }, { text: '🧬 База начинающих', url: 'https://teletype.in/@mind_project_2.0/wNeGWw2SlJJ' }],
    ],
  },
  '-1003694302570': {
    text: '<b>🧭 НАВИГАЦИЯ MINDLAB</b>\n\n<blockquote>📱 <b>Приложение MindLab</b>\nСхема приёма под твой стек, дневник, Платон и режим «Помощник». Прямо в Телеграме, качать ничего не надо.</blockquote>\n\n🧬 Ассортимент, чат, отзывы, база начинающих и основной паблик на кнопках ниже 👇',
    preview: 'https://teletype.media/@mind_project_2.0/NFOYu54H_U9',
    rows: [
      [{ text: '📱 Открыть приложение', url: 'https://t.me/mindlab_store_bot?startapp=store_pin' }],
      [{ text: '🧬 Ассортимент', url: 'https://teletype.media/@mind_project_2.0/NFOYu54H_U9' }, { text: '🧬 Чат', url: 'https://t.me/+C8s6ChftXYIwODMy' }],
      [{ text: '🧬 Отзывы', url: 'https://t.me/+D-g_WI_vL6U1MDYy' }, { text: '🧬 База начинающих', url: 'https://teletype.in/@mind_project_2.0/wNeGWw2SlJJ' }],
      [{ text: '👉 Основной информационный паблик', url: 'https://t.me/+ER79CBwDmvc5YmI6' }],
    ],
  },
};
async function postNav(env, post) {
  const nav = NAV[String(post.chat.id)];
  await tgApi(env, 'deleteMessage', { chat_id: post.chat.id, message_id: post.message_id });
  await tgApi(env, 'sendMessage', { chat_id: post.chat.id, text: nav.text, parse_mode: 'HTML', disable_notification: true, reply_markup: { inline_keyboard: nav.rows }, link_preview_options: nav.preview ? { url: nav.preview, prefer_large_media: true, show_above_text: true } : { is_disabled: true } });
}
const isNavCmd = (post) => !!(post && post.chat && NAV[String(post.chat.id)] && /^\/nav(@\w+)?\s*$/.test(String(post.text || '')));
async function onChannelPost(env, post) {
  if (isNavCmd(post)) await postNav(env, post);
}
// В группе /nav принимаем только от админа: анонимного (пишет от имени группы) или по списку админов.
async function onGroupMessage(env, msg) {
  if (!isNavCmd(msg)) return;
  let ok = !!(msg.sender_chat && msg.sender_chat.id === msg.chat.id);
  if (!ok && msg.from) {
    const r = await tgApi(env, 'getChatMember', { chat_id: msg.chat.id, user_id: msg.from.id });
    const st = r.j && r.j.result && r.j.result.status;
    ok = st === 'creator' || st === 'administrator';
  }
  if (ok) await postNav(env, msg);
}

async function ensureHook(env) {
  const info = await tgApi(env, 'getWebhookInfo', {});
  const url = info.j && info.j.result ? info.j.result.url || '' : null;
  const au = (info.j && info.j.result && info.j.result.allowed_updates) || [];
  if (url === HOOK_URL && HOOK_UPDATES.every((u) => au.includes(u))) return true;
  if (url !== '' && url !== HOOK_URL) return false;
  const set = await tgApi(env, 'setWebhook', { url: HOOK_URL, secret_token: await hookSecret(env.BOT_TOKEN), allowed_updates: HOOK_UPDATES });
  return !!(set.j && set.j.ok);
}

// Сколько дней подряд (по сегодня включительно) есть отметки приёма: из бота и из приложения.
export function streakOf(days, today) {
  const set = new Set(days);
  const [y, m, d] = today.split('-').map(Number);
  let n = 0;
  for (let i = 0; i < 400; i++) {
    const x = new Date(Date.UTC(y, m - 1, d - i));
    const k = `${x.getUTCFullYear()}-${x.getUTCMonth() + 1}-${x.getUTCDate()}`;
    if (!set.has(k)) break;
    n++;
  }
  return n;
}
// Короткая заметка Платона под отметкой. Без ИИ, по серии дней и времени приёма.
export function platonNote(n, slot) {
  if (n >= 30) return `Платон: ${n} дней подряд с отметками. Месяц курса позади, загляни в «Мой курс», там итог.`;
  if (n === 21) return 'Платон: три недели подряд. Самое время сравнить шкалы дневника с первой неделей.';
  if (n === 14) return 'Платон: две недели подряд без пропусков. Изменения обычно становятся заметны как раз к этому времени.';
  if (n === 7) return 'Платон: неделя подряд с отметками. Хороший темп.';
  if (slot === 'n') return n > 1 ? `Платон: ${n}-й день подряд. Перед сном отметь три шкалы в дневнике, это 15 секунд.` : 'Платон: записал. Перед сном отметь три шкалы в дневнике, это 15 секунд.';
  if (n > 1) return `Платон: ${n}-й день подряд с отметками.`;
  return 'Платон: записал. В приложении эта отметка тоже появится.';
}

async function onCallback(env, cq) {
  const m = /^tk:(\d{3}):(\d{4}-\d{1,2}-\d{1,2})$/.exec(String(cq.data || ''));
  const uid = cq.from && cq.from.id;
  if (!m || !uid || !SLOT_BY_RID[m[1]]) { await tgApi(env, 'answerCallbackQuery', { callback_query_id: cq.id }); return; }
  const rid = Number(m[1]), slot = SLOT_BY_RID[rid], day = m[2], now = Date.now();
  await ensureSchema(env);
  const rem = await env.DB.prepare('SELECT tz, go FROM rem WHERE user_id = ? AND kind = ? AND rid = ?').bind(uid, 'daily', rid).first();
  const tz = (rem && rem.tz) || 'UTC';
  const hm = localDay(tz, new Date(now)).hm;
  const ins = await env.DB.prepare('INSERT OR IGNORE INTO tk (user_id, day, slot, hm, at) VALUES (?,?,?,?,?)').bind(uid, day, slot, hm, now).run();
  const fresh = !!(ins && ins.meta && ins.meta.changes);
  const { results } = await env.DB.prepare('SELECT day FROM tk WHERE user_id = ? UNION SELECT day FROM tkd WHERE user_id = ?').bind(uid, uid).all();
  const n = streakOf((results || []).map((x) => x.day), localDay(tz, new Date(now)).day);
  await tgApi(env, 'answerCallbackQuery', { callback_query_id: cq.id, text: fresh ? 'Отмечено' : 'Уже отмечено' });
  if (!fresh || !cq.message) return;
  const base = String(cq.message.text || '').slice(0, 3000);
  await tgApi(env, 'editMessageText', {
    chat_id: cq.message.chat.id, message_id: cq.message.message_id,
    text: `${base}\n\n✓ Отмечено в ${hm}\n${platonNote(n, slot)}`,
    reply_markup: { inline_keyboard: [[openBtn((rem && rem.go) || 'sg-home')]] },
  });
}

async function onHook(req, env) {
  if (req.headers.get('X-Telegram-Bot-Api-Secret-Token') !== (await hookSecret(env.BOT_TOKEN))) return new Response('no', { status: 403 });
  let up; try { up = await req.json(); } catch (e) { return new Response('ok'); }
  try { if (up && up.callback_query) await onCallback(env, up.callback_query); } catch (e) {}
  try { if (up && up.channel_post) await onChannelPost(env, up.channel_post); } catch (e) {}
  try { if (up && up.message) await onGroupMessage(env, up.message); } catch (e) {}
  return new Response('ok');
}

// Приложение при открытии: присылает дни со своими отметками (для серии) и забирает отметки из бота новее since.
async function syncTaken(req, env) {
  let body;
  try { body = await req.json(); } catch (e) { return json({ ok: false }, 400); }
  const user = await checkInitData(body.initData, env.BOT_TOKEN);
  if (!user || !user.id) return json({ ok: false, reason: 'auth' }, 403);
  await ensureSchema(env);
  const days = (Array.isArray(body.days) ? body.days : []).slice(0, 40).map((d) => String(d)).filter((d) => /^\d{4}-\d{1,2}-\d{1,2}$/.test(d));
  if (days.length) await env.DB.batch(days.map((d) => env.DB.prepare('INSERT OR IGNORE INTO tkd (user_id, day) VALUES (?,?)').bind(user.id, d)));
  const since = Math.max(0, Number(body.since) || 0);
  const { results } = await env.DB.prepare('SELECT day, slot, hm, at FROM tk WHERE user_id = ? AND at > ? ORDER BY at LIMIT 200').bind(user.id, since).all();
  return json({ ok: true, rows: results || [], hook: !!env.__hook });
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
  const min = new Date(now).getUTCMinutes();
  if (min === 7) {
    const old = now - TK_KEEP_DAYS * 24 * 3600 * 1000;
    await env.DB.batch([env.DB.prepare('DELETE FROM tk WHERE at < ?').bind(old)]);
  }
  const { results } = await env.DB.prepare(
    "SELECT * FROM rem WHERE kind = 'daily' OR (kind = 'stock' AND at <= ? AND last_sent = 0)").bind(now).all();
  const toSend = due(results || [], now);
  // вебхук проверяем раз в час и перед отправкой напоминаний о приёме
  if (hookOk === null || min === 3 || (toSend.some((r) => SLOT_BY_RID[r.rid]) && !hookOk)) {
    try { hookOk = await ensureHook(env); } catch (e) { hookOk = false; }
  }
  env.__hook = !!hookOk;
  const updates = [];
  for (const r of toSend) {
    const status = await sendMessage(env, r.user_id, r, now);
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
    if (url.pathname === '/tg' && req.method === 'POST') {
      return await onHook(req, env);
    }
    if (url.pathname === '/api/taken' && req.method === 'POST') {
      try { env.__hook = !!hookOk; return await syncTaken(req, env); } catch (e) { return json({ ok: false }, 500); }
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
      let hook = null;
      try { const i = await tgApi(env, 'getWebhookInfo', {}); hook = !!(i.j && i.j.result && i.j.result.url === HOOK_URL); } catch (e) {}
      return json({ ok: true, token: !!env.BOT_TOKEN, db: !!env.DB, hook, nav: 3 });
    }
    return new Response('MindLab bot server', { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
  },
  async scheduled(event, env, ctx) {
    ctx.waitUntil(tick(env, event.scheduledTime || Date.now()));
  },
};
