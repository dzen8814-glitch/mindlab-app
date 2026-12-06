;(function () {
  // Платон пишет первым: одна короткая заметка в день при первом открытии Главной (ml-pl-*).
  if (window.MLPlatonDaily) return;
  var LS = window.localStorage, URL_AI = 'https://functions.yandexcloud.net/d4eesh3mfhvrlqts0jvv';
  function get(k) { try { var v = LS.getItem(k); return v ? JSON.parse(v) : null; } catch (e) { try { return LS.getItem(k); } catch (e2) { return null; } } }
  function set(k, v) { try { LS.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function pad(n) { return String(n).padStart(2, '0'); }
  function dk(d) { return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); }
  function dp(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function ago(n) { var d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - n); return d; }
  function today() { return dp(new Date()); }
  function dev() {
    var e = null; try { e = LS.getItem('ml-dev-id'); } catch (x) {}
    if (!e || !/^[A-Za-z0-9-]{8,64}$/.test(e)) { e = 'ml-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10); try { LS.setItem('ml-dev-id', e); } catch (x) {} }
    return e;
  }
  var SLN = { f: 'утренний натощак', b: 'утренний с едой', l: 'дневной', n: 'вечерний' };
  var DL = ['фокус', 'мотивация', 'энергия', 'настроение', 'спокойствие', 'сон'];
  function me() {
    var o = [];
    try {
      var seen = get('ml-seen') || []; o.push('дней в приложении: ' + (Array.isArray(seen) ? seen.length : 0));
      var last = get('ml-pl-last'); if (last && last !== today()) { var g = Math.round((new Date(today()) - new Date(last)) / 864e5); if (g > 1) o.push('пауза: не открывал приложение ' + (g - 1) + ' дн.'); }
      var cs = get('ml-course-start'); if (cs) { var cd = Math.floor((new Date(today()) - new Date(cs)) / 864e5) + 1; if (cd > 0) o.push('день курса: ' + cd); }
      var td = get('ml-today'); if (td && typeof td === 'object' && td.day) o.push('курс Помощника: день ' + td.day + ', сделано ' + (td.doneN || 0) + ' из ' + (td.total || 0) + (td.next ? ', следующий шаг: ' + td.next : ''));
      var tk = get('ml-taken') || {}, rows = [];
      for (var i = 7; i >= 1; i--) { var r = tk[dk(ago(i))]; if (r && typeof r === 'object') rows.push(Object.keys(r).filter(function (k) { return r[k]; }).length); else rows.push(0); }
      var tt = tk[dk(new Date())] || {};
      if (Object.keys(tk).length) o.push('отмечено приёмов по дням за прошлую неделю (старые → вчера): ' + rows.join(', ') + '; сегодня отмечено: ' + (Object.keys(tt).filter(function (k) { return tt[k]; }).map(function (k) { return SLN[k] || k; }).join(', ') || 'ничего'));
      else o.push('отметки приёма не ведёт');
      var di = get('ml-diary') || {}, dd = [];
      for (var j = 7; j >= 1; j--) { var v = di[dp(ago(j))]; if (Array.isArray(v)) dd.push(DL.map(function (l, q) { return v[q] == null ? null : l + ' ' + v[q]; }).filter(Boolean).join(' ')); }
      o.push(dd.length ? 'дневник за неделю (0–10): ' + dd.join(' | ') : 'дневник за неделю пуст');
      var gm = get('ml-games') || {}, GN = { schulte: ['Шульте', 'с', 1], stroop: ['Цвет или слово', 'отв.', 0], 'switch': ['Переключение', 'мс', 1], time: ['Чувство времени', '%', 1] };
      Object.keys(GN).forEach(function (k) { var h = Array.isArray(gm[k]) ? gm[k].filter(function (x) { return x && typeof x.v === 'number'; }) : []; if (!h.length) return; var vs = h.map(function (x) { return x.v; }); var best = GN[k][2] ? Math.min.apply(0, vs) : Math.max.apply(0, vs); o.push('разминка «' + GN[k][0] + '»: игр ' + h.length + ', лучший ' + (Math.round(best * 10) / 10) + ' ' + GN[k][1] + ', последний ' + (Math.round(vs[vs.length - 1] * 10) / 10) + ' ' + GN[k][1]); });
      var rx = (get('ml-react') || []).filter(function (x) { return x && typeof x.ms === 'number'; });
      if (rx.length) o.push('тест реакции: ' + rx.length + ' раз, лучший ' + Math.round(Math.min.apply(0, rx.map(function (x) { return x.ms; }))) + ' мс, последний ' + Math.round(rx[rx.length - 1].ms) + ' мс');
    } catch (e) {}
    if (!get('ml-pl-first')) o.push('первая заметка: да');
    return o.join('\n').slice(0, 1800);
  }
  function screen() { return String(location.hash || '').replace(/^#/, '').split(/[/?]/)[0]; }
  var css = null, box = null, busy = false;
  function ui() {
    if (box) return box;
    css = document.createElement('style');
    css.textContent = '#ml-pl-day{position:fixed;right:12px;bottom:150px;z-index:32;width:min(300px,calc(100vw - 24px));box-sizing:border-box;padding:14px 14px 12px 16px;background:#F2F3F4;color:#0D0F12;border-radius:18px 18px 6px 18px;box-shadow:0 14px 36px rgba(0,0,0,.55),0 0 0 1px rgba(0,209,230,.35);font:400 13.5px/1.45 Geist,sans-serif;opacity:0;translate:0 12px;scale:.96;transition:opacity .45s,translate .5s cubic-bezier(.16,1,.3,1),scale .5s cubic-bezier(.16,1,.3,1);pointer-events:none}#ml-pl-day.on{opacity:1;translate:0 0;scale:1;pointer-events:auto}#ml-pl-day .pd-h{font:500 10px "Geist Mono",monospace;letter-spacing:.12em;text-transform:uppercase;color:#4A6B72;margin-bottom:6px}#ml-pl-day .pd-row{display:flex;gap:8px;margin-top:10px}#ml-pl-day button{min-height:38px;border-radius:999px;font:500 11px "Geist Mono",monospace;letter-spacing:.08em;text-transform:uppercase;cursor:pointer}#ml-pl-day .pd-go{flex:1;border:0;background:#0D0F12;color:#F2F3F4}#ml-pl-day .pd-ch{flex:1;border:1.5px solid rgba(13,15,18,.3);background:transparent;color:#0D0F12}#ml-pl-day .pd-x{width:38px;flex:none;border:1.5px solid rgba(13,15,18,.25);background:transparent;color:#0D0F12;font:400 18px/1 Geist,sans-serif}@media (prefers-reduced-motion:reduce){#ml-pl-day{transition:none}}';
    document.head.appendChild(css);
    box = document.createElement('div'); box.id = 'ml-pl-day'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', 'Платон');
    document.body.appendChild(box); return box;
  }
  var GO = { games: ['Разминка', 'games-hub'], react: ['Тест реакции', 'bio-react'], day: ['Мой день', 'ch-matrix-sub'], diary: ['Дневник', 'sg-diary'] };
  function nav(s) { try { if (window.__ml && window.__ml.go) { window.__ml.go(s); return; } } catch (e) {} location.hash = '#' + s; }
  function toChat(m) {
    try {
      var log = get('ml-lab-log') || { msgs: [] }; var msgs = Array.isArray(log.msgs) ? log.msgs : [];
      msgs.push({ who: 'lab', ps: String(m.text).split(/\n+/).filter(Boolean).map(function (t) { return { t: t, c: '' }; }), links: [], acts: [] });
      set('ml-lab-log', { at: Date.now(), msgs: msgs.slice(-40) });
    } catch (e) {}
    nav('laborant');
  }
  function hide(ignored) {
    if (!box) return; box.classList.remove('on');
    var ign = +(get('ml-pl-ign') || 0); set('ml-pl-ign', ignored ? ign + 1 : 0);
  }
  function show(m) {
    var b = ui(), g = m.go && GO[m.go] && !(m.go === 'day' && get('ml-mode') === 'bio') ? GO[m.go] : null;
    b.innerHTML = '';
    var h = document.createElement('div'); h.className = 'pd-h'; h.textContent = 'Платон · заметка дня'; b.appendChild(h);
    String(m.text).split(/\n+/).filter(Boolean).forEach(function (t) { var p = document.createElement('div'); p.style.marginTop = '4px'; p.textContent = t; b.appendChild(p); });
    var row = document.createElement('div'); row.className = 'pd-row';
    if (g) { var a = document.createElement('button'); a.className = 'pd-go'; a.type = 'button'; a.textContent = g[0] + ' →'; a.onclick = function () { hide(false); nav(g[1]); }; row.appendChild(a); }
    var c = document.createElement('button'); c.className = g ? 'pd-ch' : 'pd-go'; c.type = 'button'; c.textContent = 'Ответить'; c.onclick = function () { hide(false); toChat(m); }; row.appendChild(c);
    var x = document.createElement('button'); x.className = 'pd-x'; x.type = 'button'; x.setAttribute('aria-label', 'Закрыть'); x.textContent = '×'; x.onclick = function () { hide(true); }; row.appendChild(x);
    b.appendChild(row);
    requestAnimationFrame(function () { b.classList.add('on'); });
    clearTimeout(show._t); show._t = setTimeout(function () { if (b.classList.contains('on')) hide(true); }, 25000);
  }
  function ready() {
    if (screen() !== 'sg-home' || busy) return false;
    if (window.__mlSplash || (window.MLBioIntroPending && window.MLBioIntroPending())) return false;
    if (!get('ml-mode')) return false;
    var hello = get('ml-lab-hello'); if (!hello) return false;
    var t = new Date(), td = dk(t); if (hello === td) return false; // в первый день Платон уже поздоровался
    if (get('ml-pl-day') === today()) return false;
    if (+(get('ml-pl-quiet') || 0) === 1) return false;
    if (+(get('ml-pl-ign') || 0) >= 2) { var lastIgn = get('ml-pl-ign-at'); if (!lastIgn) set('ml-pl-ign-at', today()); else if ((new Date(today()) - new Date(lastIgn)) / 864e5 < 4) return false; else { set('ml-pl-ign', 0); set('ml-pl-ign-at', null); } }
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return false;
    return true;
  }
  function run() {
    if (!ready()) return;
    busy = true;
    var hh = new Date().getHours(), now = ['вс', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб'][new Date().getDay()] + ' ' + new Date().getDate() + '.' + (new Date().getMonth() + 1) + ' ' + pad(hh) + ':' + pad(new Date().getMinutes()) + (hh < 12 ? ', утро' : hh < 18 ? ', день' : ', вечер');
    var notes = (get('ml-lab-notes') || []).map(function (x) { return x && x.t || x; }).filter(Boolean).slice(-10);
    var stack = get('ml-stack'); stack = stack ? (typeof stack === 'string' ? stack : JSON.stringify(stack)).slice(0, 200) : '';
    var body = { device: dev(), kind: 'daily', q: 'заметка дня', history: [], refs: [], ctx: { now: now, mode: get('ml-mode') === 'bio' ? 'Биохакер' : 'Помощник', stack: stack, me: me(), notes: notes } };
    var ctl = typeof AbortController !== 'undefined' ? new AbortController() : null, to = setTimeout(function () { try { ctl && ctl.abort(); } catch (e) {} }, 20000);
    fetch(URL_AI, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: ctl ? ctl.signal : undefined })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) {
        busy = false; set('ml-pl-day', today()); set('ml-pl-last', today());
        if (!d || !d.answer) return;
        set('ml-pl-first', 1);
        if (Array.isArray(d.notes) && d.notes.length) { var N = get('ml-lab-notes') || []; d.notes.forEach(function (t) { if (!N.some(function (x) { return x.t === t; })) N.push({ t: t, d: Date.now() }); }); set('ml-lab-notes', N.slice(-10)); }
        if (/зачем|ради чего/i.test(d.answer)) { var N2 = get('ml-lab-notes') || []; if (!N2.some(function (x) { return /спрашивал зачем/.test(x.t); })) { N2.push({ t: 'спрашивал зачем ' + today(), d: Date.now() }); set('ml-lab-notes', N2.slice(-10)); } }
        if (screen() === 'sg-home') show({ text: d.answer, go: d.go });
        try { window.MLStats && window.MLStats.event('Платон · заметка дня', {}); } catch (e) {}
      })
      .catch(function () { busy = false; })
      .then(function () { clearTimeout(to); });
  }
  window.addEventListener('hashchange', function () { if (box && screen() !== 'sg-home') box.classList.remove('on'); setTimeout(run, 2500); });
  window.addEventListener('ml-splash-done', function () { setTimeout(run, 3000); });
  window.addEventListener('ml-bi-done', function () { setTimeout(run, 3000); });
  setTimeout(run, 4000);
  window.MLPlatonDaily = { run: run, me: me };
})();
