;(function () {
  // «Мой прогресс»: экран поверх приложения. Вкладки Сегодня / Неделя / Всё время,
  // индекс, капсулы, график фокуса, плитки, «Разбор недели» (6 глав, раз в неделю от Платона),
  // профиль «Большая пятёрка» (TIPI, 10 вопросов) и тенденции. Данные только из localStorage.
  if (window.MLProgress) return;
  var LS = window.localStorage, URL_AI = 'https://functions.yandexcloud.net/d4eesh3mfhvrlqts0jvv';
  var ACC = '#7FEAF4';
  function get(k) { try { var v = LS.getItem(k); return v ? JSON.parse(v) : null; } catch (e) { return null; } }
  function set(k, v) { try { LS.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function pad(n) { return String(n).padStart(2, '0'); }
  function dk(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function ago(n) { var d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - n); return d; }
  function fmt(x, n) { if (x == null || isNaN(x)) return '—'; var m = Math.pow(10, n == null ? 1 : n); return String(Math.round(x * m) / m).replace('.', ','); }
  function dl(a, b) { if (a == null || b == null) return ''; var d = a - b; return Math.abs(d) < .05 ? '±0' : (d > 0 ? '+' : '−') + fmt(Math.abs(d)); }
  function avg(a) { a = a.filter(function (x) { return typeof x === 'number'; }); return a.length ? a.reduce(function (s, x) { return s + x; }, 0) / a.length : null; }
  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  var MON = ['янв', 'фев', 'мар', 'апр', 'мая', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];
  function dlabel(d) { return d.getDate() + ' ' + MON[d.getMonth()]; }
  function ev(a) { try { window.MLStats && window.MLStats.event('Прогресс', { a: a }); } catch (e) {} }

  // ---------- данные
  var SC = { focus: 0, motiv: 1, energy: 2, mood: 3, calm: 4, sleep: 5 };
  function diary() { var d = get('ml-diary'); return d && typeof d === 'object' ? d : {}; }
  function dayVal(d, key, sc) { var v = d[key]; return Array.isArray(v) && typeof v[sc] === 'number' ? v[sc] : null; }
  function series(sc, n) { var d = diary(), out = []; for (var i = n - 1; i >= 0; i--) { var x = ago(i); out.push({ d: x, v: dayVal(d, dk(x), sc) }); } return out; }
  function rangeAvg(sc, from, to) { var d = diary(), a = []; for (var i = from; i <= to; i++) a.push(dayVal(d, dk(ago(i)), sc)); return avg(a); }
  function firstDiary() { var ks = Object.keys(diary()).filter(function (k) { var v = diary()[k]; return Array.isArray(v) && v.some(function (x) { return typeof x === 'number'; }); }).sort(); return ks.length ? ks[0] : null; }
  function weeks(sc) {
    var f = firstDiary(); if (!f) return [];
    var start = new Date(f + 'T12:00:00'), d = diary(), out = [];
    var total = Math.floor((new Date(dk(new Date()) + 'T12:00:00') - start) / 864e5) + 1;
    var nW = Math.min(8, Math.ceil(total / 7));
    for (var w = 0; w < nW; w++) { var a = []; for (var i = 0; i < 7; i++) { var x = new Date(start); x.setDate(x.getDate() + w * 7 + i); a.push(dayVal(d, dk(x), sc)); } out.push(avg(a)); }
    return out;
  }
  function course() {
    var done = get('ml-done-general') || {}, ok = get('ml-dayok-general') || {}, dn = +(get('ml-dayn-general') || 1);
    var coreDays = Object.keys(done).filter(function (k) { var x = done[k] || {}; return x.step && x.start; }).length;
    var tasks = 0; Object.keys(done).forEach(function (k) { tasks += Object.keys(done[k] || {}).filter(function (t) { return done[k][t]; }).length; });
    var t7 = dk(ago(6)), t14 = dk(ago(13)), wk = 0, pwk = 0, tw = 0, tpw = 0;
    Object.keys(ok).forEach(function (k) { var dt = ok[k]; var n = Object.keys(done[k] || {}).filter(function (t) { return done[k][t]; }).length; if (dt >= t7) { wk++; tw += n; } else if (dt >= t14) { pwk++; tpw += n; } });
    var cells = []; for (var i = 1; i <= 14; i++) { var day = dn - 14 + i; if (day < 1) { cells.push(-1); continue; } var x = done[day] || {}; cells.push(x.step && x.start ? 2 : Object.keys(x).length ? 1 : (day <= dn ? 0 : -1)); }
    return { dayN: dn, coreDays: coreDays, tasks: tasks, wk: wk, pwk: pwk, tw: tw, tpw: tpw, cells: cells, today: done[dn] || {} };
  }
  function games() {
    var g = get('ml-games') || {}, h = Array.isArray(g.schulte) ? g.schulte.filter(function (x) { return x && typeof x.v === 'number'; }) : [];
    if (!h.length) return null;
    var vs = h.map(function (x) { return x.v; });
    return { n: h.length, best: Math.min.apply(0, vs), first: vs[0], last: vs[vs.length - 1], hist: vs.slice(-8) };
  }
  function prac() { var p = get('ml-prac') || {}, n = 0, t7 = dk(ago(6)); Object.keys(p).forEach(function (k) { if (k >= t7) n += Object.keys(p[k] || {}).length; }); return { week: n, today: p[dk(new Date())] || {} }; }
  function index(from, to) { var a = [SC.focus, SC.calm, SC.sleep, SC.mood, SC.energy].map(function (s) { return rangeAvg(s, from, to); }); var m = avg(a); return m == null ? null : Math.round(m * 10); }
  function firstIndex() { var f = firstDiary(); if (!f) return null; var start = new Date(f + 'T12:00:00'); var off = Math.floor((new Date(dk(new Date()) + 'T12:00:00') - start) / 864e5); return index(Math.max(0, off - 6), off); }

  // ---------- Большая пятёрка (TIPI, 10 пунктов, 1–7)
  var TIPI = [
    ['общительный, полный энергии', 'E', 1], ['критичный, любящий спорить', 'A', -1], ['надёжный, собранный', 'C', 1], ['тревожный, легко расстраиваюсь', 'S', -1], ['открытый новому, непростой', 'O', 1],
    ['сдержанный, тихий', 'E', -1], ['отзывчивый, тёплый', 'A', 1], ['неорганизованный, беспечный', 'C', -1], ['спокойный, эмоционально ровный', 'S', 1], ['обычный, без творческой жилки', 'O', -1]
  ];
  var B5 = { S: 'Эмоциональная устойчивость', C: 'Добросовестность', O: 'Открытость опыту', E: 'Экстраверсия', A: 'Доброжелательность' };
  var B5T = {
    S: ['Стресс выбивает тебя легче среднего. Дыхание и «время для беспокойства» помогают как раз с этим.', 'Ты держишь ровный тон даже в напряжённые дни.'],
    C: ['Структура извне помогает тебе больше всего: шаг дня, время и таймер.', 'Ты умеешь доводить начатое до конца, это сильная опора.'],
    O: ['Тебе спокойнее с проверенными приёмами, поэтому повторяй то, что работает.', 'Тебе интересно новое, поэтому мы чаще меняем практики и эксперименты.'],
    E: ['Силы ты набираешь в тишине: блоки без телефона подходят тебе лучше всего.', 'Тебя заряжают люди. Расскажи кому-то о своей цели, это добавит топлива.'],
    A: ['Ты прямой и умеешь отстаивать своё. Это помогает защищать время под главное дело.', 'Ты легко идёшь навстречу людям. Следи, чтобы чужие просьбы не съедали главное дело.']
  };
  function b5score(ans) { var r = { O: 0, C: 0, E: 0, A: 0, S: 0 }; TIPI.forEach(function (q, i) { var v = ans[i]; r[q[1]] += q[2] > 0 ? v : 8 - v; }); Object.keys(r).forEach(function (k) { r[k] = Math.round((r[k] / 2 - 1) / 6 * 100); }); return r; }

  // ---------- стили
  var css = null;
  function style() {
    if (css) return; css = document.createElement('style');
    css.textContent = [
      '#mlp{position:fixed;inset:0;z-index:70;background:#0B0E11;color:#F2F3F4;font-family:Geologica,Onest,Geist,sans-serif;overflow-y:auto;-webkit-overflow-scrolling:touch;opacity:0;transition:opacity .35s}',
      '#mlp.on{opacity:1}',
      '#mlp .hero{position:relative;padding:max(14px,env(safe-area-inset-top)) 18px 30px;background-image:linear-gradient(180deg,rgba(8,10,12,.30),rgba(8,10,12,0) 30%,rgba(8,10,12,.45) 70%,#0B0E11),url(img/hero_forest.jpg);background-size:cover;background-position:center}',
      '#mlp .lg{position:relative;background:linear-gradient(160deg,rgba(255,255,255,.16),rgba(255,255,255,.04) 45%,rgba(255,255,255,.08)) padding-box,linear-gradient(140deg,rgba(255,255,255,.55),rgba(255,255,255,.06) 35%,rgba(255,255,255,.04) 65%,rgba(255,255,255,.28)) border-box;border:1px solid transparent;backdrop-filter:blur(24px) saturate(160%);-webkit-backdrop-filter:blur(24px) saturate(160%);box-shadow:inset 0 1px 1px rgba(255,255,255,.35),0 18px 40px rgba(0,0,0,.35)}',
      '#mlp .lg::after{content:"";position:absolute;inset:0;border-radius:inherit;pointer-events:none;background:radial-gradient(120% 60% at 15% 0%,rgba(255,255,255,.16),transparent 55%)}',
      '#mlp button{font-family:inherit;color:inherit;cursor:pointer}',
      '#mlp .k{font-size:11px;letter-spacing:.2em;color:' + ACC + '}',
      '#mlp .ser{font-family:"Cormorant Garamond",Georgia,serif;font-weight:500}',
      '#mlp .card{border-radius:30px;padding:18px;display:flex;flex-direction:column;gap:10px}',
      '#mlp .mut{color:rgba(242,243,244,.62)}',
      '#mlp .tab{min-height:38px;border:0;border-radius:999px;background:transparent;color:rgba(242,243,244,.62);font-size:13.5px;font-weight:500}',
      '#mlp .tab.on{background:rgba(255,255,255,.22);box-shadow:inset 0 1px 1px rgba(255,255,255,.45);color:#F2F3F4}',
      '#mlp .chip{min-height:34px;padding:0 12px;border-radius:999px;border:1px solid rgba(255,255,255,.16);background:transparent;color:rgba(242,243,244,.72);font-size:12.5px}',
      '#mlp .chip.on{background:rgba(255,255,255,.2);border-color:rgba(255,255,255,.45);color:#F2F3F4}',
      '#mlp .btn{min-height:50px;border-radius:999px;font-size:14.5px;font-weight:500}',
      '@keyframes mlpr{from{opacity:0;transform:translateY(12px)}to{opacity:1;transform:none}}#mlp .rs{animation:mlpr .7s cubic-bezier(.16,1,.3,1) both}',
      '@keyframes mlpu{0%,100%{opacity:.35;transform:scale(1)}50%{opacity:.8;transform:scale(1.25)}}#mlp .pu{transform-box:fill-box;transform-origin:center;animation:mlpu 2.6s ease-in-out infinite}',
      '@keyframes mlpd{from{stroke-dashoffset:1400}to{stroke-dashoffset:0}}#mlp .dr{stroke-dasharray:1400;animation:mlpd 1.8s cubic-bezier(.3,.7,.2,1) both}',
      '@keyframes mlpf{from{transform:scaleY(0)}to{transform:none}}#mlp .fl{transform-origin:50% 100%;animation:mlpf 1.2s cubic-bezier(.2,.9,.2,1) .2s both}',
      '@keyframes mlpx{from{transform:scaleX(0)}to{transform:none}}#mlp .gx{transform-origin:0 50%;animation:mlpx 1s cubic-bezier(.2,.9,.2,1) .2s both}',
      '#mlp.still .rs,#mlp.still .fl,#mlp.still .dr,#mlp.still .gx{animation:none}',
      '@media (prefers-reduced-motion:reduce){#mlp .rs,#mlp .pu,#mlp .dr,#mlp .fl,#mlp .gx{animation:none}}'
    ].join('\n');
    document.head.appendChild(css);
    var f = document.createElement('link'); f.rel = 'stylesheet'; f.href = 'https://fonts.googleapis.com/css2?family=Geologica:wght@200;300;400;500;600&family=Cormorant+Garamond:wght@500&display=swap'; document.head.appendChild(f);
  }

  // ---------- геометрия
  function smooth(vals, w, h, top, bot, mx, mn) {
    var pts = [], n = vals.length; vals.forEach(function (v, i) { if (v == null) return; pts.push([n > 1 ? i * w / (n - 1) : w / 2, top + (1 - (v - mn) / (mx - mn)) * (h - top - bot)]); });
    if (!pts.length) return { d: '', pts: [] };
    var d = 'M' + pts[0][0].toFixed(1) + ' ' + pts[0][1].toFixed(1);
    for (var i = 1; i < pts.length; i++) { var a = pts[i - 1], b = pts[i], cx = (a[0] + b[0]) / 2; d += ' C' + cx.toFixed(1) + ' ' + a[1].toFixed(1) + ' ' + cx.toFixed(1) + ' ' + b[1].toFixed(1) + ' ' + b[0].toFixed(1) + ' ' + b[1].toFixed(1); }
    return { d: d, pts: pts };
  }
  var CX = 195, CY = 210, R = 138, A0 = 200, A1 = 340;
  function apt(v) { var a = (A0 + (A1 - A0) * v / 100) * Math.PI / 180; return [CX + R * Math.cos(a), CY + R * Math.sin(a)]; }
  var ARCL = R * (A1 - A0) * Math.PI / 180;
  function arcD() { var p0 = apt(0), p1 = apt(100); return 'M' + p0[0].toFixed(1) + ' ' + p0[1].toFixed(1) + ' A' + R + ' ' + R + ' 0 0 1 ' + p1[0].toFixed(1) + ' ' + p1[1].toFixed(1); }
  var IC = { f: 'M9 3.5a5.5 5.5 0 100 11 5.5 5.5 0 000-11zM9 7.2a1.8 1.8 0 100 3.6 1.8 1.8 0 000-3.6z', c: 'M2.5 10c2-3 4-3 6.5 0s4.5 3 6.5 0', s: 'M13.5 11.5A5.5 5.5 0 016.5 4.5a5.5 5.5 0 107 7z', d: 'M3 6.5a2.5 2.5 0 012.5-2.5h7A2.5 2.5 0 0115 6.5v6a2.5 2.5 0 01-2.5 2.5h-7A2.5 2.5 0 013 12.5zM6 9.5l2 2 4-4' };

  // ---------- состояние
  var root = null, st = { tab: 'week', sel: null, m: 'f', ch: 0, quiz: null };
  function close() { if (!root) return; root.classList.remove('on'); var r = root; root = null; cancelAnimationFrame(animId); setTimeout(function () { r.remove(); }, 350); document.documentElement.style.overflow = ''; }
  var animId = 0;
  function animArc(from, to) {
    var t0 = Date.now();
    cancelAnimationFrame(animId);
    (function step() {
      if (!root) return;
      var k = Math.min(1, (Date.now() - t0) / 1300), e = 1 - Math.pow(1 - k, 3), v = from + (to - from) * e;
      var p = apt(v), el;
      if ((el = root.querySelector('#mlp-val'))) el.setAttribute('stroke-dashoffset', (ARCL * (1 - v / 100)).toFixed(1));
      if ((el = root.querySelector('#mlp-glw'))) el.setAttribute('stroke-dashoffset', (ARCL * (1 - v / 100)).toFixed(1));
      root.querySelectorAll('.mlp-kn').forEach(function (c) { c.setAttribute('cx', p[0].toFixed(1)); c.setAttribute('cy', p[1].toFixed(1)); });
      if ((el = root.querySelector('#mlp-n'))) el.textContent = String(Math.round(v));
      if (k < 1) animId = requestAnimationFrame(step);
    })();
  }

  // ---------- разбор недели
  function weekKey() { var d = new Date(); var t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())); var day = t.getUTCDay() || 7; t.setUTCDate(t.getUTCDate() + 4 - day); var y = new Date(Date.UTC(t.getUTCFullYear(), 0, 1)); return t.getUTCFullYear() + '-W' + Math.ceil(((t - y) / 864e5 + 1) / 7); }
  function stats() {
    var c = course(), g = games(), p = prac();
    var names = { focus: 'фокус', calm: 'спокойствие', sleep: 'сон', mood: 'настроение', energy: 'энергия' };
    var now = {}, prev = {}, first = {};
    Object.keys(names).forEach(function (k) { now[k] = rangeAvg(SC[k], 0, 6); prev[k] = rangeAvg(SC[k], 7, 13); var w = weeks(SC[k]); first[k] = w.length ? w[0] : null; });
    var best = null, low = null;
    Object.keys(names).forEach(function (k) { if (now[k] != null && first[k] != null) { var dlt = now[k] - first[k]; if (!best || dlt > best.d) best = { k: k, n: names[k], d: dlt }; } if (now[k] != null && (!low || now[k] < low.v)) low = { k: k, n: names[k], v: now[k] }; });
    var fs = series(SC.focus, 7), top = null; fs.forEach(function (x) { if (x.v != null && (!top || x.v > top.v)) top = x; });
    var DAYS = ['воскресенье', 'понедельник', 'вторник', 'среду', 'четверг', 'пятницу', 'субботу'];
    return { c: c, g: g, p: p, now: now, prev: prev, first: first, best: best, low: low, topDay: top ? DAYS[top.d.getDay()] : null, topV: top ? top.v : null, fs: fs };
  }
  function localReview(S) {
    var c = S.c, ch = [];
    ch.push({ kick: 'НЕДЕЛЯ В ОДНОЙ ФРАЗЕ', title: c.wk >= 5 && c.wk >= c.pwk ? 'Ты стал человеком, который начинает.' : c.wk >= 3 ? 'Ты держишь ритм, даже когда неделя плотная.' : 'Неделя была тяжёлой, и ты всё равно здесь.', ps: [
      'Главное за неделю сделано в ' + c.wk + ' ' + (c.wk === 1 ? 'день' : c.wk < 5 && c.wk > 1 ? 'дня' : 'дней') + (c.pwk ? ', на прошлой неделе было ' + c.pwk + '.' : '.'),
      S.best && S.best.d > 0.3 ? 'Сильнее всего с первой недели вырос показатель «' + S.best.n + '»: +' + fmt(S.best.d) + '.' : 'Каждый отмеченный день делает следующий старт чуточку проще.'] });
    ch.push({ kick: 'ЧТО ПРОИСХОДИТ В ГОЛОВЕ', title: 'Мозг протаптывает тропинку', ps: ['Пока привычка новая, каждый старт требует усилия от лобной коры: она отвечает за самоконтроль, и запуск стоит ей заметных усилий. С повторениями запуск переходит к базальным ганглиям, и дело начинается почти само.', 'В исследовании привычек (Лалли, 2010) на это уходило в среднем около 66 дней. У тебя ' + c.coreDays + ' ' + (c.coreDays % 10 === 1 && c.coreDays % 100 !== 11 ? 'день' : 'дней') + ' с главным шагом.'], viz: 'habit' });
    ch.push({ kick: 'ТВОЯ СУПЕРСИЛА', title: S.topDay ? 'Лучший день: ' + S.topDay : 'Ровный фокус', ps: [S.topDay ? 'В ' + S.topDay + ' фокус в дневнике был ' + fmt(S.topV) + '. Вспомни, что в тот день было иначе: время старта, сон, место. Это твой рецепт хорошего дня.' : 'Заполняй фокус в дневнике, и здесь появится твой лучший день недели и его рецепт.'], viz: 'week' });
    ch.push({ kick: 'ПОЧЕМУ ЭТО МОТИВИРУЕТ', title: 'Маленькие победы складываются', ps: ['Тереза Амабайл из Гарварда разобрала около 12 тысяч дневниковых записей сотрудников. Сильнее всего мотивацию поднимал прогресс в важной работе, даже совсем небольшой.', 'Каждое отмеченное дело работает так же: мозг видит движение и охотнее берётся за следующее.'], viz: 'wins' });
    ch.push({ kick: 'ГДЕ ЕЩЁ ЕСТЬ ЗАПАС', title: S.low ? 'Запас: ' + S.low.n : 'Запас есть всегда', ps: [S.low ? 'Ниже всего на этой неделе ' + S.low.n + ': ' + fmt(S.low.v) + ' из 10. ' + (S.low.k === 'sleep' ? 'Попробуй ложиться в одно время и убрать телефон за 30 минут до сна.' : S.low.k === 'calm' ? 'Длинный выдох успокаивает нервную систему: 3 минуты циклических вздохов вечером хорошо работают.' : S.low.k === 'energy' ? 'Короткая прогулка днём и сон 7+ часов чаще всего возвращают энергию.' : 'Маленькое приятное дело в начале дня поднимает настроение и запускает остальное.') : 'Заполняй дневник, и здесь появится одна точка роста на следующую неделю.'], viz: 'pair' });
    ch.push({ kick: 'ВЫЗОВ НА НЕДЕЛЮ', title: c.wk >= 5 ? 'Удержи ритм, добавь практику' : 'Пять дней из семи', ps: [c.wk >= 5 ? 'Сохрани главный шаг 5 дней из 7 и добавь одну короткую практику вечером. В следующем разборе покажу, как это отразилось.' : 'Цель на неделю простая: главный шаг 5 дней из 7. Пусть шаг будет совсем маленьким, главное начать.'], viz: 'goal' });
    return ch;
  }
  function loadReview(S, cb) {
    var wk = weekKey(), saved = get('ml-weekly');
    if (saved && saved.wk === wk && Array.isArray(saved.ch) && saved.ch.length === 6) return cb(saved.ch, saved.no);
    var local = localReview(S), no = (saved && saved.no || 0) + 1;
    set('ml-weekly', { wk: wk, ch: local, no: no, src: 'local' });
    cb(local, no);
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
    var dev = null; try { dev = LS.getItem('ml-dev-id'); } catch (e) {}
    if (!dev || !/^[A-Za-z0-9-]{8,64}$/.test(dev)) { dev = 'ml-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10); try { LS.setItem('ml-dev-id', dev); } catch (e) {} }
    if (Object.keys(diary()).length < 3 && S.c.coreDays < 3) return;
    var me = []; ['focus', 'calm', 'sleep', 'mood', 'energy'].forEach(function (k) { me.push(k + ': эта неделя ' + fmt(S.now[k]) + ', прошлая ' + fmt(S.prev[k]) + ', первая неделя ' + fmt(S.first[k])); });
    me.push('дней с главным шагом всего ' + S.c.coreDays + ', на этой неделе ' + S.c.wk + ', на прошлой ' + S.c.pwk + '; дел на этой неделе ' + S.c.tw + ', на прошлой ' + S.c.tpw);
    if (S.g) me.push('Шульте: игр ' + S.g.n + ', первый ' + fmt(S.g.first) + ' с, лучший ' + fmt(S.g.best) + ' с');
    me.push('практик за неделю ' + S.p.week);
    if (S.topDay) me.push('лучший день по фокусу: ' + S.topDay + ' (' + fmt(S.topV) + ')');
    if (S.low) me.push('самый низкий показатель недели: ' + S.low.n + ' ' + fmt(S.low.v));
    var notes = (get('ml-lab-notes') || []).map(function (x) { return x && x.t || x; }).filter(Boolean).slice(-10);
    fetch(URL_AI, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ device: dev, kind: 'weekly', q: 'разбор недели', history: [], refs: [], ctx: { me: me.join('\n'), notes: notes, mode: 'Помощник' } }) })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) {
        if (!d || !Array.isArray(d.chapters) || d.chapters.length !== 6) return;
        var VZ = [null, 'habit', 'week', 'wins', 'pair', 'goal'];
        var ch = d.chapters.map(function (x, i) { return { kick: local[i].kick, title: String(x.title || local[i].title).slice(0, 90), ps: (Array.isArray(x.ps) ? x.ps : local[i].ps).slice(0, 3).map(function (p) { return String(p).slice(0, 420); }), viz: VZ[i] }; });
        set('ml-weekly', { wk: wk, ch: ch, no: no, src: 'ai' });
        if (root && st.tab !== 'day') render();
      }).catch(function () {});
  }
  function vizHtml(v, S) {
    var c = S.c;
    if (v === 'habit') { var p = Math.min(100, Math.round(c.coreDays / 66 * 100)); return '<div style="display:flex;flex-direction:column;gap:6px;margin-top:4px"><div style="position:relative;height:16px;border-radius:8px;background:rgba(255,255,255,.08);box-shadow:inset 0 1px 2px rgba(0,0,0,.4)"><div class="gx" style="position:absolute;left:2px;top:2px;bottom:2px;width:calc(' + Math.max(4, p) + '% - 4px);border-radius:6px;background:linear-gradient(90deg,rgba(127,234,244,.4),#BFF6FB);box-shadow:0 0 12px rgba(127,234,244,.5)"></div></div><div style="display:flex;justify-content:space-between;font-size:12px" class="mut"><span>ты здесь: ' + c.coreDays + '</span><span>~66 дней: дело идёт само</span></div></div>'; }
    if (v === 'week') { var D = ['вс', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб'], mx = 0; S.fs.forEach(function (x) { if (x.v != null && x.v > mx) mx = x.v; }); return '<div style="display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:6px;align-items:end;height:110px;margin-top:4px">' + S.fs.map(function (x) { var top = x.v != null && x.v === mx && mx > 0; return '<div style="display:flex;flex-direction:column;align-items:center;gap:5px;height:100%;justify-content:flex-end"><span style="font-size:11.5px;color:' + (top ? '#F2F3F4' : 'rgba(242,243,244,.5)') + '">' + (x.v == null ? '' : fmt(x.v)) + '</span><div class="fl" style="width:100%;height:' + (x.v == null ? 4 : Math.round(8 + x.v / 10 * 70)) + 'px;border-radius:10px;background:' + (top ? 'linear-gradient(180deg,#E6FDFF,#7FEAF4)' : 'rgba(255,255,255,.16)') + ';box-shadow:' + (top ? '0 0 14px rgba(127,234,244,.6)' : 'none') + '"></div><span style="font-size:10.5px" class="mut">' + D[x.d.getDay()] + '</span></div>'; }).join('') + '</div>'; }
    if (v === 'wins') return '<div style="display:flex;align-items:baseline;gap:10px;margin-top:4px"><span style="font-weight:200;font-size:64px;line-height:1;letter-spacing:-.04em">' + c.tw + '</span><span style="font-size:14px" class="mut">' + (c.tw % 10 === 1 && c.tw % 100 !== 11 ? 'дело' : 'дел') + ' за неделю' + (c.tpw ? '<br>прошлая: ' + c.tpw : '') + '</span></div>';
    if (v === 'pair') { if (!S.low || !S.best) return ''; return '<div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin-top:4px"><div class="lg" style="border-radius:20px;padding:12px"><div style="font-size:12px" class="mut">растёт сильнее всего</div><div style="font-weight:200;font-size:26px">' + esc(S.best.n) + '</div></div><div class="lg" style="border-radius:20px;padding:12px"><div style="font-size:12px" class="mut">точка роста</div><div style="font-weight:200;font-size:26px;color:#F5C28B">' + esc(S.low.n) + '</div></div></div>'; }
    if (v === 'goal') { var acc = (get('ml-weekly') || {}).acc; return '<button type="button" data-a="accept" class="btn" style="margin-top:6px;border:1px solid rgba(255,255,255,.4);background:' + (acc ? ACC : 'rgba(255,255,255,.12)') + ';color:' + (acc ? '#0B0E11' : '#F2F3F4') + ';box-shadow:inset 0 1px 1px rgba(255,255,255,.5)">' + (acc ? 'Вызов принят ✓' : 'Принять вызов') + '</button>'; }
    return '';
  }
  function reviewCard(S) {
    var data = null, no = 1; loadReview(S, function (ch, n) { data = ch; no = n; });
    var i = Math.max(0, Math.min(5, st.ch)), c = data[i];
    var next = new Date(); next.setDate(next.getDate() + ((11 - next.getDay()) % 7 || 7));
    return '<section class="lg card rs"><div style="display:flex;align-items:center;gap:12px"><span style="width:44px;height:44px;flex:none;border-radius:50%;background:radial-gradient(circle at 35% 30%,#FFFFFF,#7FEAF4 55%,rgba(0,140,160,.85));box-shadow:0 0 22px rgba(127,234,244,.5)"></span><div style="flex:1"><div style="font-size:16px;font-weight:500">Разбор недели · №' + no + '</div><div style="font-size:12px" class="mut">от Платона</div></div><span style="font-size:12px" class="mut">' + (i + 1) + ' / 6</span></div>'
      + '<div style="display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:4px">' + data.map(function (_, j) { return '<button type="button" data-a="ch" data-i="' + j + '" aria-label="Глава ' + (j + 1) + '" style="height:18px;border:0;padding:7px 0;background:transparent"><span style="display:block;height:4px;border-radius:2px;background:' + (j <= i ? '#BFF6FB' : 'rgba(255,255,255,.18)') + ';box-shadow:' + (j === i ? '0 0 8px rgba(127,234,244,.7)' : 'none') + '"></span></button>'; }).join('') + '</div>'
      + '<div class="rs" style="display:flex;flex-direction:column;gap:10px;min-height:200px"><span class="k">' + esc(c.kick) + '</span><h3 class="ser" style="margin:0;font-size:31px;line-height:1.12">' + esc(c.title) + '</h3>' + c.ps.map(function (p) { return '<p style="margin:0;font-size:15px;line-height:1.6;color:rgba(242,243,244,.86)">' + esc(p) + '</p>'; }).join('') + vizHtml(c.viz, S) + '</div>'
      + '<div style="display:flex;gap:10px"><button type="button" data-a="prev" aria-label="Назад" class="lg" style="width:50px;height:50px;border-radius:50%;display:flex;align-items:center;justify-content:center;opacity:' + (i ? 1 : .4) + '"><svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M10 3L5 8l5 5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"></path></svg></button><button type="button" data-a="next" class="lg btn" style="flex:1">' + (i === 5 ? 'Сначала' : 'Дальше') + '</button></div>'
      + '<div style="font-size:11.5px;text-align:center" class="mut">Новый разбор каждую неделю · следующий ' + dlabel(next) + '</div></section>';
  }

  // ---------- блоки
  function capsHtml(caps) {
    return '<div class="rs" style="display:flex;justify-content:space-between;margin:20px 8px 0">' + caps.map(function (c) {
      var p = Math.max(.08, Math.min(1, c.p || 0));
      return '<div style="display:flex;flex-direction:column;align-items:center;gap:8px"><div class="lg" style="width:62px;height:104px;border-radius:31px;overflow:hidden"><div class="fl" style="position:absolute;left:4px;right:4px;bottom:4px;height:calc(' + Math.round(p * 100) + '% - 8px);border-radius:27px;background:linear-gradient(180deg,rgba(191,246,251,.85),rgba(127,234,244,.35));box-shadow:inset 0 1px 1px rgba(255,255,255,.8),0 0 18px rgba(127,234,244,.35)"></div><div style="position:absolute;top:12px;left:0;right:0;display:flex;justify-content:center"><svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><path d="' + IC[c.ic] + '" fill="none" stroke="#F2F3F4" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"></path></svg></div><div style="position:absolute;bottom:12px;left:0;right:0;text-align:center;font-size:17px;font-weight:500;color:#0B0E11">' + esc(c.v) + '</div></div><span style="font-size:11.5px;color:rgba(242,243,244,.85)">' + c.n + '</span><span style="font-size:11px;color:' + ACC + ';margin-top:-6px">' + esc(c.d || '') + '</span></div>';
    }).join('') + '</div>';
  }
  function heroHtml(h) {
    var p0 = apt(0);
    return '<div class="rs" style="position:relative;height:250px;margin:4px -18px 0"><svg viewBox="0 0 390 250" width="100%" height="250" aria-hidden="true" style="position:absolute;left:0;top:0;overflow:visible"><defs><linearGradient id="mlpvg" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#5FD7E6"></stop><stop offset=".7" stop-color="#BFF6FB"></stop><stop offset="1" stop-color="#FFFFFF"></stop></linearGradient><radialGradient id="mlpkn" cx="35%" cy="30%" r="70%"><stop offset="0" stop-color="#FFFFFF"></stop><stop offset=".45" stop-color="rgba(255,255,255,.55)"></stop><stop offset="1" stop-color="rgba(255,255,255,.12)"></stop></radialGradient><filter id="mlpgw" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="6"></feGaussianBlur></filter></defs>'
      + '<path d="' + arcD() + '" fill="none" stroke="rgba(255,255,255,.10)" stroke-width="18" stroke-linecap="round"></path>'
      + '<path id="mlp-glw" d="' + arcD() + '" fill="none" stroke="url(#mlpvg)" stroke-width="26" stroke-linecap="round" stroke-dasharray="' + ARCL.toFixed(1) + '" stroke-dashoffset="' + ARCL.toFixed(1) + '" filter="url(#mlpgw)" opacity=".55"></path>'
      + '<path id="mlp-val" d="' + arcD() + '" fill="none" stroke="url(#mlpvg)" stroke-width="18" stroke-linecap="round" stroke-dasharray="' + ARCL.toFixed(1) + '" stroke-dashoffset="' + ARCL.toFixed(1) + '"></path>'
      + (h.start != null ? '<circle cx="' + apt(h.start)[0].toFixed(1) + '" cy="' + apt(h.start)[1].toFixed(1) + '" r="8" fill="rgba(255,255,255,.12)" stroke="rgba(255,255,255,.8)" stroke-width="1.2" stroke-dasharray="2 2"></circle>' : '')
      + '<circle class="pu mlp-kn" cx="' + p0[0] + '" cy="' + p0[1] + '" r="20" fill="rgba(255,255,255,.18)"></circle><circle class="mlp-kn" cx="' + p0[0] + '" cy="' + p0[1] + '" r="13" fill="url(#mlpkn)" stroke="rgba(255,255,255,.85)" stroke-width="1"></circle></svg>'
      + '<div style="position:absolute;left:0;right:0;top:152px;text-align:center"><div id="mlp-n" style="font-weight:200;font-size:76px;line-height:1;letter-spacing:-.04em">' + (h.v == null ? '—' : '0') + '</div><div style="font-size:10.5px;letter-spacing:.26em;color:rgba(242,243,244,.8);margin-top:8px">' + esc(h.label) + '</div></div></div>'
      + '<div class="rs" style="text-align:center;padding:0 10px"><h1 class="ser" style="margin:0;font-size:40px;line-height:1.1">' + esc(h.head) + '</h1><p style="margin:12px 0 0;font-size:15px;line-height:1.5;color:rgba(242,243,244,.86)">' + esc(h.lead) + '</p></div>';
  }
  function focusCard() {
    var s = series(SC.focus, 14), vals = s.map(function (x) { return x.v; }), have = vals.filter(function (v) { return v != null; });
    if (have.length < 2) return '<section class="lg card rs"><span style="font-size:16px;font-weight:500">Фокус за 2 недели</span><p class="mut" style="margin:0;font-size:14px;line-height:1.5">Здесь появится график, когда в дневнике будет хотя бы 2 дня с оценкой фокуса. Дневник занимает 15 секунд.</p></section>';
    var base = avg(have), mn = Math.min.apply(0, have.concat([base])) - .8, mx = Math.max.apply(0, have.concat([base])) + .6;
    var sm = smooth(vals, 326, 150, 26, 18, mx, mn), by = 26 + (1 - (base - mn) / (mx - mn)) * 106;
    var idxs = []; vals.forEach(function (v, i) { if (v != null) idxs.push(i); });
    var sel = st.sel != null && vals[st.sel] != null ? st.sel : idxs[idxs.length - 1], sp = sm.pts[idxs.indexOf(sel)];
    var hits = s.map(function (x, i) { return '<button type="button" data-a="sel" data-i="' + i + '" aria-label="' + dlabel(x.d) + '" style="flex:1;border:0;background:transparent;padding:0"' + (x.v == null ? ' disabled' : '') + '></button>'; }).join('');
    var last = have[have.length - 1], st1 = last >= base + .3 ? 'Выше обычного' : last <= base - .3 ? 'Ниже обычного' : 'Как обычно';
    return '<section class="lg card rs"><div style="display:flex;justify-content:space-between;align-items:center"><span style="font-size:16px;font-weight:500">Фокус за 2 недели</span><span style="font-size:12px;font-weight:600;color:#0B0E11;background:' + ACC + ';border-radius:999px;padding:5px 11px">' + st1 + '</span></div>'
      + '<div style="display:flex;align-items:baseline;gap:10px"><span style="font-weight:200;font-size:40px;letter-spacing:-.03em">' + fmt(vals[sel]) + '</span><span style="font-size:13px" class="mut">' + (sel === 13 ? 'сегодня, ' : '') + dlabel(s[sel].d) + ' · обычно ' + fmt(base) + '</span></div>'
      + '<div style="position:relative"><svg viewBox="0 0 326 150" width="100%" height="150" role="img" aria-label="Фокус за 14 дней" style="overflow:visible"><defs><linearGradient id="mlpca" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + ACC + '" stop-opacity=".35"></stop><stop offset="1" stop-color="' + ACC + '" stop-opacity="0"></stop></linearGradient><linearGradient id="mlpcl" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="' + ACC + '" stop-opacity=".5"></stop><stop offset="1" stop-color="#FFFFFF"></stop></linearGradient><filter id="mlpcg" x="-10%" y="-40%" width="120%" height="180%"><feGaussianBlur stdDeviation="4"></feGaussianBlur></filter></defs>'
      + '<rect x="0" y="' + (by - 11).toFixed(1) + '" width="326" height="22" rx="11" fill="rgba(255,255,255,.06)"></rect><line x1="0" y1="' + by.toFixed(1) + '" x2="326" y2="' + by.toFixed(1) + '" stroke="rgba(242,243,244,.35)" stroke-dasharray="2 5" stroke-linecap="round"></line>'
      + '<path d="' + sm.d + ' L' + sm.pts[sm.pts.length - 1][0].toFixed(1) + ' 150 L' + sm.pts[0][0].toFixed(1) + ' 150 Z" fill="url(#mlpca)"></path><path class="dr" d="' + sm.d + '" fill="none" stroke="url(#mlpcl)" stroke-width="7" filter="url(#mlpcg)" opacity=".6"></path><path class="dr" d="' + sm.d + '" fill="none" stroke="url(#mlpcl)" stroke-width="2.5" stroke-linecap="round"></path>'
      + '<line x1="' + sp[0].toFixed(1) + '" y1="14" x2="' + sp[0].toFixed(1) + '" y2="150" stroke="rgba(255,255,255,.35)" stroke-dasharray="2 4"></line><circle class="pu" cx="' + sp[0].toFixed(1) + '" cy="' + sp[1].toFixed(1) + '" r="12" fill="rgba(127,234,244,.25)"></circle><circle cx="' + sp[0].toFixed(1) + '" cy="' + sp[1].toFixed(1) + '" r="5.5" fill="#FFFFFF" stroke="' + ACC + '" stroke-width="2.5"></circle></svg>'
      + '<div style="position:absolute;inset:0;display:flex">' + hits + '</div></div>'
      + '<div style="display:flex;justify-content:space-between;font-size:11px" class="mut"><span>' + dlabel(s[0].d) + '</span><span>' + dlabel(s[7].d) + '</span><span>' + dlabel(s[13].d) + '</span></div>'
      + '<div style="font-size:11.5px" class="mut">Полоса: твой обычный уровень · нажми на день</div></section>';
  }
  function tile(t, v, u, stx, vis) { return '<div class="lg" style="border-radius:28px;padding:16px;display:flex;flex-direction:column;gap:4px;min-height:150px;box-sizing:border-box"><span style="font-size:13px;color:rgba(242,243,244,.72)">' + t + '</span><span style="font-weight:200;font-size:32px;letter-spacing:-.03em;margin-top:4px">' + v + '<span style="font-size:14px" class="mut">' + u + '</span></span><div style="margin-top:auto">' + vis + '</div><span style="display:flex;align-items:center;gap:6px;font-size:12px;font-weight:500;color:' + ACC + ';margin-top:8px"><span style="width:6px;height:6px;border-radius:50%;background:' + ACC + ';box-shadow:0 0 8px ' + ACC + '"></span>' + stx + '</span></div>'; }
  function tilesHtml() {
    var calm = rangeAvg(SC.calm, 0, 6), calmP = rangeAvg(SC.calm, 7, 13), c = course(), g = games(), sl = series(SC.sleep, 7);
    var gp = Math.max(0, Math.min(1, (calm || 0) / 10)), ga = Math.PI * (1 - gp), gx = 40 + 32 * Math.cos(Math.PI + Math.PI * gp), gy = 40 + 32 * Math.sin(Math.PI + Math.PI * gp);
    var vCalm = '<svg width="80" height="44" viewBox="0 0 80 44" aria-hidden="true"><path d="M8 40 A32 32 0 0 1 72 40" fill="none" stroke="rgba(255,255,255,.14)" stroke-width="7" stroke-linecap="round"></path><path class="dr" d="M8 40 A32 32 0 0 1 ' + gx.toFixed(1) + ' ' + gy.toFixed(1) + '" fill="none" stroke="' + ACC + '" stroke-width="7" stroke-linecap="round"></path><circle cx="' + gx.toFixed(1) + '" cy="' + gy.toFixed(1) + '" r="5" fill="#FFFFFF"></circle></svg>';
    var vSleep = '<div style="display:flex;gap:5px;align-items:flex-end;height:40px">' + sl.map(function (x, i) { return '<span class="fl" style="flex:1;height:' + (x.v == null ? 8 : Math.round(18 + Math.max(0, x.v - 3) / 7 * 82)) + '%;border-radius:4px;background:' + (i === 6 ? '#FFFFFF' : 'rgba(255,255,255,.28)') + '"></span>'; }).join('') + '</div>';
    var vDays = '<div style="display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:5px">' + c.cells.map(function (v) { return '<span style="aspect-ratio:1;border-radius:50%;background:' + (v === 2 ? ACC : v === 1 ? 'rgba(127,234,244,.35)' : v === 0 ? 'rgba(255,255,255,.14)' : 'transparent') + ';' + (v === -1 ? 'border:1px dashed rgba(255,255,255,.25);' : '') + (v === 2 ? 'box-shadow:0 0 6px ' + ACC : '') + '"></span>'; }).join('') + '</div>';
    var vSch = '', schV = '—', schS = 'Сыграй в Шульте';
    if (g) { var inv = g.hist.map(function (v) { return -v; }), sp = smooth(inv, 80, 34, 5, 5, Math.max.apply(0, inv) + .3, Math.min.apply(0, inv) - .3); vSch = '<svg width="100%" height="36" viewBox="0 0 80 34" preserveAspectRatio="none" aria-hidden="true"><path class="dr" d="' + sp.d + '" fill="none" stroke="' + ACC + '" stroke-width="2" stroke-linecap="round" vector-effect="non-scaling-stroke"></path></svg>'; schV = fmt(g.best); schS = g.first > g.best ? '−' + fmt(g.first - g.best) + ' с от старта' : 'первый результат'; }
    var calmSt = calm == null ? 'Нет оценок' : calmP == null ? 'Первая неделя' : calm >= calmP + .3 ? 'Выше прошлой недели' : calm <= calmP - .3 ? 'Ниже прошлой недели' : 'Как обычно';
    var slv = avg(sl.map(function (x) { return x.v; }));
    return '<section class="rs" style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px">'
      + tile('Спокойствие', fmt(calm), '/10', calmSt, vCalm) + tile('Сон', fmt(slv), '/10', slv == null ? 'Нет оценок' : 'за 7 ночей', vSleep)
      + tile('Дни с главным шагом', String(c.cells.filter(function (v) { return v === 2; }).length), '/14', 'за 2 недели', vDays) + tile('Рекорд Шульте', schV, g ? ' с' : '', schS, vSch) + '</section>';
  }
  function weeksCard() {
    var M = { f: ['Фокус', SC.focus], c: ['Спокойствие', SC.calm], s: ['Сон', SC.sleep], e: ['Энергия', SC.energy] }, w = weeks(M[st.m][1]);
    var vals = w.filter(function (v) { return v != null; });
    var chips = '<div style="display:flex;gap:6px;flex-wrap:wrap">' + Object.keys(M).map(function (k) { return '<button type="button" data-a="m" data-k="' + k + '" class="chip' + (k === st.m ? ' on' : '') + '">' + M[k][0] + '</button>'; }).join('') + '</div>';
    if (vals.length < 2) return '<section class="lg card rs"><span style="font-size:16px;font-weight:500">Прогресс по неделям</span>' + chips + '<p class="mut" style="margin:0;font-size:14px;line-height:1.5">График по неделям появится, когда дневнику будет больше недели. Каждая неделя станет столбиком, и будет видно, куда ты движешься.</p></section>';
    var lo = Math.min.apply(0, vals), hi = Math.max.apply(0, vals);
    var bars = w.map(function (v, i) { var last = i === w.length - 1, h = v == null ? 20 : Math.round(30 + (v - lo * .6) / Math.max(.1, hi - lo * .6) * 110); return '<div style="display:flex;flex-direction:column;align-items:center;gap:8px;height:100%;justify-content:flex-end"><span style="font-weight:300;font-size:16px;color:' + (last ? '#F2F3F4' : 'rgba(242,243,244,.6)') + '">' + fmt(v) + '</span><div class="lg fl" style="width:100%;height:' + h + 'px;border-radius:20px;overflow:hidden;animation-delay:' + (i * .07) + 's"><div style="position:absolute;inset:3px;border-radius:17px;background:' + (last ? 'linear-gradient(180deg,#E6FDFF,#7FEAF4 60%,rgba(127,234,244,.55))' : 'linear-gradient(180deg,rgba(191,246,251,.45),rgba(127,234,244,.12))') + ';box-shadow:inset 0 1px 1px rgba(255,255,255,.7)"></div></div></div>'; }).join('');
    var lbl = w.map(function (_, i) { return '<span>' + (i === w.length - 1 ? 'сейчас' : 'нед ' + (i + 1)) + '</span>'; }).join('');
    var dlt = vals[vals.length - 1] - vals[0];
    return '<section class="lg card rs"><div style="display:flex;justify-content:space-between;align-items:baseline"><span style="font-size:16px;font-weight:500">Прогресс по неделям</span><span style="font-size:12px" class="mut">с ' + dlabel(new Date(firstDiary() + 'T12:00:00')) + '</span></div>' + chips
      + '<div style="display:flex;align-items:baseline;gap:10px"><span style="font-weight:200;font-size:40px;letter-spacing:-.03em">' + fmt(vals[vals.length - 1]) + '</span><span style="font-size:13px;color:' + ACC + '">' + (dlt >= 0 ? '+' : '−') + fmt(Math.abs(dlt)) + ' с первой недели</span></div>'
      + '<div style="display:grid;grid-template-columns:repeat(' + w.length + ',minmax(0,1fr));gap:' + (w.length > 5 ? 8 : 16) + 'px;align-items:end;height:180px;padding:0 4px">' + bars + '</div><div style="display:grid;grid-template-columns:repeat(' + w.length + ',minmax(0,1fr));gap:' + (w.length > 5 ? 8 : 16) + 'px;padding:0 4px;text-align:center;font-size:11px" class="mut">' + lbl + '</div></section>';
  }
  function trendCard() {
    var rows = [['Фокус', SC.focus], ['Спокойствие', SC.calm], ['Сон', SC.sleep], ['Энергия', SC.energy]].map(function (r) {
      var w = weeks(r[1]).filter(function (v) { return v != null; }); if (w.length < 2) return '';
      var d = w[w.length - 1] - w[w.length - 2], tot = w[w.length - 1] - w[0], up = 0; for (var i = 1; i < w.length; i++) if (w[i] > w[i - 1] + .1) up++;
      var tag = d > .2 ? (up >= 2 ? '↑ ' + up + ' нед. подряд' : '↑ растёт') : d < -.2 ? '↓ просел' : '→ ровно', col = d > .2 ? ACC : d < -.2 ? '#F5C28B' : '#C9CDD2';
      var sp = smooth(w, 84, 30, 4, 4, Math.max.apply(0, w) + .3, Math.min.apply(0, w) - .3);
      return '<div style="display:flex;align-items:center;gap:12px;padding:10px 0;border-top:1px solid rgba(255,255,255,.08)"><span style="flex:1;font-size:14px;white-space:nowrap">' + r[0] + '<span class="mut" style="font-size:12px"> ' + dl(w[w.length - 1], w[0]) + '</span></span><svg width="84" height="30" viewBox="0 0 84 30" aria-hidden="true"><path class="dr" d="' + sp.d + '" fill="none" stroke="' + col + '" stroke-width="2" stroke-linecap="round"></path></svg><span style="width:104px;white-space:nowrap;text-align:right;font-size:12px;font-weight:500;color:' + col + '">' + tag + '</span></div>';
    }).join('');
    if (!rows) return '';
    return '<section class="lg card rs" style="padding-bottom:10px"><span style="font-size:16px;font-weight:500">Куда ты идёшь</span><span style="font-size:12.5px;margin-top:-6px" class="mut">тенденция по неделям, дневник</span>' + rows + '</section>';
  }
  function b5Card() {
    var res = get('ml-bigfive') || [];
    if (!res.length) return '<section class="lg card rs"><div style="display:flex;justify-content:space-between;align-items:baseline"><span style="font-size:16px;font-weight:500">Твой профиль</span><span style="font-size:12px" class="mut">Большая пятёрка</span></div><p style="margin:0;font-size:14.5px;line-height:1.55;color:rgba(242,243,244,.85)">10 коротких вопросов, около минуты. Узнаешь свои сильные стороны по самой изученной модели личности, а приложение подстроит советы под тебя. Через пару недель тест можно пройти снова и увидеть изменения.</p><button type="button" data-a="quiz" class="btn" style="border:0;background:' + ACC + ';color:#0B0E11">Пройти тест · 1 минута</button></section>';
    var a = res[0].s, b = res[res.length - 1].s, more = res.length > 1;
    var rows = ['S', 'C', 'O', 'E', 'A'].map(function (k) { return '<div style="display:flex;flex-direction:column;gap:6px;padding:10px 0;border-top:1px solid rgba(255,255,255,.08)"><div style="display:flex;justify-content:space-between;font-size:14px"><span>' + B5[k] + '</span><span class="mut">' + (more ? a[k] + ' → <span style="color:#F2F3F4">' + b[k] + '</span>' : '<span style="color:#F2F3F4">' + b[k] + '</span>') + '</span></div><div style="position:relative;height:10px;border-radius:5px;background:rgba(255,255,255,.08)"><div class="gx" style="position:absolute;left:0;top:0;bottom:0;width:' + Math.max(3, b[k]) + '%;border-radius:5px;background:linear-gradient(90deg,rgba(127,234,244,.35),#BFF6FB)"></div>' + (more ? '<div style="position:absolute;top:-4px;bottom:-4px;left:' + a[k] + '%;width:2px;border-radius:1px;background:rgba(255,255,255,.75)"></div>' : '') + '</div><div style="font-size:12.5px;line-height:1.45" class="mut">' + B5T[k][b[k] >= 50 ? 1 : 0] + '</div></div>'; }).join('');
    var lastD = new Date(res[res.length - 1].d + 'T12:00:00'), canRe = (Date.now() - lastD) / 864e5 >= 14;
    return '<section class="lg card rs" style="gap:4px"><div style="display:flex;justify-content:space-between;align-items:baseline"><span style="font-size:16px;font-weight:500">Твой профиль</span><span style="font-size:12px" class="mut">Большая пятёрка · 10 вопросов</span></div>'
      + (more ? '<div style="display:flex;gap:14px;font-size:11.5px;margin:6px 0 4px" class="mut"><span style="display:flex;align-items:center;gap:6px"><span style="width:2px;height:12px;background:rgba(255,255,255,.75)"></span>первый тест, ' + dlabel(new Date(res[0].d + 'T12:00:00')) + '</span><span style="display:flex;align-items:center;gap:6px"><span style="width:14px;height:6px;border-radius:3px;background:#BFF6FB"></span>сейчас</span></div>' : '')
      + rows + '<div style="font-size:11.5px;line-height:1.45;padding:8px 0 4px" class="mut">Черты личности меняются медленно, за месяцы. Сильнее всего от регулярной работы над собой растёт эмоциональная устойчивость: обзор 207 исследований, Roberts и коллеги, 2017.</div>'
      + (canRe ? '<button type="button" data-a="quiz" class="lg btn" style="margin:6px 0 8px">Пройти тест снова</button>' : '<div style="font-size:12px;padding-bottom:8px" class="mut">Повторить тест можно с ' + dlabel(new Date(lastD.getTime() + 14 * 864e5)) + '</div>') + '</section>';
  }
  function todayCard() {
    var c = course(), p = prac(), dia = diary()[dk(new Date())];
    var items = [['Шаг к цели', c.today.step], ['5 минут таймера', c.today.start], ['Практика: дыхание или медитация', p.today.breathe || p.today.med || p.today.body || p.today.notice], ['Дневник: оценки дня', Array.isArray(dia) && dia.some(function (x) { return typeof x === 'number'; })]];
    return '<section class="lg card rs" style="padding-bottom:8px"><div style="display:flex;justify-content:space-between;align-items:baseline"><span style="font-size:16px;font-weight:500">Сегодня</span><span style="font-size:12px" class="mut">день ' + c.dayN + ' курса</span></div><div>' + items.map(function (it) {
      return '<div style="display:flex;align-items:center;gap:12px;padding:11px 0;border-top:1px solid rgba(255,255,255,.08)">' + (it[1] ? '<span style="width:26px;height:26px;border-radius:50%;background:' + ACC + ';display:flex;align-items:center;justify-content:center;box-shadow:0 0 10px rgba(127,234,244,.6)"><svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><path d="M2.5 6.5l2.2 2.2 4.8-5" fill="none" stroke="#0B0E11" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"></path></svg></span>' : '<span style="width:26px;height:26px;border-radius:50%;border:1.5px dashed rgba(255,255,255,.35)"></span>') + '<span style="flex:1;font-size:14.5px">' + it[0] + '</span></div>';
    }).join('') + '</div><button type="button" data-a="day" class="lg btn" style="margin:8px 0">Открыть «Мой день»</button></section>';
  }
  function quizHtml() {
    var q = st.quiz, i = q.i;
    if (i >= 10) return '';
    var it = TIPI[i];
    return '<div class="rs" style="position:fixed;inset:0;z-index:2;background:rgba(5,7,9,.75);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);display:flex;align-items:flex-end"><div class="lg" style="width:100%;border-radius:30px 30px 0 0;padding:22px 18px max(22px,env(safe-area-inset-bottom));display:flex;flex-direction:column;gap:14px;background:#14181C">'
      + '<div style="display:flex;justify-content:space-between;align-items:center"><span class="k">ВОПРОС ' + (i + 1) + ' ИЗ 10</span><button type="button" data-a="qclose" aria-label="Закрыть" style="width:40px;height:40px;border:0;background:transparent;font-size:22px">×</button></div>'
      + '<div style="font-size:14px" class="mut">Насколько это про тебя: я…</div><div class="ser" style="font-size:30px;line-height:1.15">' + it[0] + '</div>'
      + '<div style="display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:6px">' + [1, 2, 3, 4, 5, 6, 7].map(function (v) { return '<button type="button" data-a="qa" data-v="' + v + '" class="lg" style="height:48px;border-radius:14px;font-size:16px">' + v + '</button>'; }).join('') + '</div>'
      + '<div style="display:flex;justify-content:space-between;font-size:12px" class="mut"><span>совсем не про меня</span><span>точно про меня</span></div></div></div>';
  }

  // ---------- сборка
  function render() {
    if (!root) return;
    var y = root.scrollTop, tab = st.tab, S = stats();
    var hd = {}, caps = [];
    var fT = rangeAvg(SC.focus, 0, 0), cT = rangeAvg(SC.calm, 0, 0), sT = rangeAvg(SC.sleep, 0, 0);
    var fW = rangeAvg(SC.focus, 0, 6), cW = rangeAvg(SC.calm, 0, 6), sW = rangeAvg(SC.sleep, 0, 6);
    if (tab === 'day') {
      var iD = index(0, 0), cc = S.c;
      hd = { v: iD, label: 'ИНДЕКС ДНЯ', head: iD == null ? 'Как ты сегодня?' : iD >= 65 ? 'Хороший день' : iD >= 45 ? 'Ровный день' : 'Тяжёлый день', lead: iD == null ? 'Отметь фокус, энергию и сон в дневнике, и здесь появится индекс дня.' : (cc.today.step && cc.today.start ? 'Главное на сегодня сделано.' : 'Главное на сегодня ещё впереди: шаг к цели и 5 минут таймера.') + ' Индекс считается по твоим оценкам в дневнике.' };
      caps = [{ n: 'Фокус', v: fmt(fT), p: (fT || 0) / 10, ic: 'f' }, { n: 'Спокойствие', v: fmt(cT), p: (cT || 0) / 10, ic: 'c' }, { n: 'Сон', v: fmt(sT), p: (sT || 0) / 10, ic: 's' }, { n: 'Главное', v: (cc.today.step ? 1 : 0) + (cc.today.start ? 1 : 0) + '/2', p: ((cc.today.step ? 1 : 0) + (cc.today.start ? 1 : 0)) / 2, ic: 'd' }];
    } else if (tab === 'week') {
      var iW = index(0, 6), iP = index(7, 13);
      hd = { v: iW, label: 'ИНДЕКС НЕДЕЛИ', head: iW == null ? 'Неделя только началась' : iP != null && iW >= iP + 3 ? 'Хорошая неделя' : iP != null && iW <= iP - 3 ? 'Непростая неделя' : 'Ровная неделя', lead: iW == null ? 'Заполняй дневник 15 секунд в день, и здесь появится итог недели.' : (iP != null ? 'Индекс ' + iW + ', на прошлой неделе был ' + iP + '. ' : 'Индекс по твоему дневнику за 7 дней. ') + (S.best && S.best.d > .3 ? 'Сильнее всего с начала вырос показатель «' + S.best.n + '».' : 'Смотри разбор недели ниже.') };
      caps = [{ n: 'Фокус', v: fmt(fW), p: (fW || 0) / 10, ic: 'f', d: dl(fW, S.prev.focus) }, { n: 'Спокойствие', v: fmt(cW), p: (cW || 0) / 10, ic: 'c', d: dl(cW, S.prev.calm) }, { n: 'Сон', v: fmt(sW), p: (sW || 0) / 10, ic: 's', d: dl(sW, S.prev.sleep) }, { n: 'Дни курса', v: String(S.c.wk), p: S.c.wk / 7, ic: 'd', d: 'из 7' }];
    } else {
      var iN = index(0, 6), iF = firstIndex();
      hd = { v: iN, start: iF, label: iF != null ? 'ИНДЕКС · НА СТАРТЕ БЫЛ ' + iF : 'ИНДЕКС СЕЙЧАС', head: iF != null && iN != null && iN > iF ? 'Ты растёшь' : 'Твой путь', lead: iF != null && iN != null ? 'С первой недели индекс ' + (iN >= iF ? 'вырос' : 'изменился') + ' с ' + iF + ' до ' + iN + '. Дней с главным шагом: ' + S.c.coreDays + '.' : 'Здесь будет видно, как ты меняешься неделя за неделей.' };
      var d = function (k) { return S.first[k] != null && S.now[k] != null ? S.now[k] - S.first[k] : null; };
      caps = [{ n: 'Фокус', v: d('focus') == null ? '—' : (d('focus') >= 0 ? '+' : '−') + fmt(Math.abs(d('focus'))), p: (S.now.focus || 0) / 10, ic: 'f', d: S.first.focus != null ? 'с ' + fmt(S.first.focus) : '' }, { n: 'Спокойствие', v: d('calm') == null ? '—' : (d('calm') >= 0 ? '+' : '−') + fmt(Math.abs(d('calm'))), p: (S.now.calm || 0) / 10, ic: 'c', d: S.first.calm != null ? 'с ' + fmt(S.first.calm) : '' }, { n: 'Сон', v: d('sleep') == null ? '—' : (d('sleep') >= 0 ? '+' : '−') + fmt(Math.abs(d('sleep'))), p: (S.now.sleep || 0) / 10, ic: 's' }, { n: 'Дней', v: String(S.c.coreDays), p: Math.min(1, S.c.coreDays / 42), ic: 'd', d: 'из 42' }];
    }
    var body = tab === 'day' ? todayCard() + tilesHtml() : tab === 'week' ? reviewCard(S) + focusCard() + tilesHtml() : weeksCard() + reviewCard(S) + b5Card() + trendCard();
    root.innerHTML = '<div class="hero"><div style="display:flex;justify-content:space-between;align-items:center"><button type="button" data-a="close" aria-label="Закрыть" class="lg" style="width:46px;height:46px;border-radius:50%;display:flex;align-items:center;justify-content:center"><svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><path d="M11 3L5 9l6 6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"></path></svg></button><span style="font-size:14px;letter-spacing:.34em;font-weight:500">ПРОГРЕСС</span><span style="width:46px"></span></div>'
      + '<div class="lg" style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:4px;border-radius:999px;padding:4px;margin-top:18px">' + [['day', 'Сегодня'], ['week', 'Неделя'], ['all', 'Всё время']].map(function (t) { return '<button type="button" data-a="tab" data-t="' + t[0] + '" aria-pressed="' + (t[0] === tab) + '" class="tab' + (t[0] === tab ? ' on' : '') + '">' + t[1] + '</button>'; }).join('') + '</div>'
      + capsHtml(caps) + heroHtml(hd) + '</div>'
      + '<div style="padding:6px 16px max(40px,env(safe-area-inset-bottom));display:flex;flex-direction:column;gap:12px;position:relative">' + body + '</div>'
      + (st.quiz ? quizHtml() : '');
    root.scrollTop = y;
    root.classList.toggle('still', !st.animNext); st.animNext = false;
    if (hd.v != null) { if (st.anim) { st.anim = false; animArc(tab === 'all' && hd.start != null ? hd.start : 0, hd.v); } else { animId = 0; (function () { var v = hd.v, p = apt(v), el; if ((el = root.querySelector('#mlp-val'))) el.setAttribute('stroke-dashoffset', (ARCL * (1 - v / 100)).toFixed(1)); if ((el = root.querySelector('#mlp-glw'))) el.setAttribute('stroke-dashoffset', (ARCL * (1 - v / 100)).toFixed(1)); root.querySelectorAll('.mlp-kn').forEach(function (c) { c.setAttribute('cx', p[0].toFixed(1)); c.setAttribute('cy', p[1].toFixed(1)); }); if ((el = root.querySelector('#mlp-n'))) el.textContent = String(v); })(); } }
  }
  function onClick(e) {
    var b = e.target.closest('[data-a]'); if (!b || !root) return;
    var a = b.getAttribute('data-a');
    if (a === 'close') return close();
    if (a === 'tab') { st.tab = b.getAttribute('data-t'); st.sel = null; st.anim = true; st.animNext = true; ev('tab:' + st.tab); return render(); }
    if (a === 'sel') { st.sel = +b.getAttribute('data-i'); return render(); }
    if (a === 'm') { st.m = b.getAttribute('data-k'); return render(); }
    if (a === 'ch') { st.ch = +b.getAttribute('data-i'); return render(); }
    if (a === 'next') { st.ch = st.ch >= 5 ? 0 : st.ch + 1; ev('review:' + st.ch); return render(); }
    if (a === 'prev') { st.ch = Math.max(0, st.ch - 1); return render(); }
    if (a === 'accept') { var w = get('ml-weekly') || {}; w.acc = !w.acc; set('ml-weekly', w); ev('challenge'); return render(); }
    if (a === 'quiz') { st.quiz = { i: 0, ans: [] }; ev('quiz'); return render(); }
    if (a === 'qclose') { st.quiz = null; return render(); }
    if (a === 'qa') { st.quiz.ans.push(+b.getAttribute('data-v')); st.quiz.i++; if (st.quiz.i >= 10) { var r = get('ml-bigfive') || []; r.push({ d: dk(new Date()), s: b5score(st.quiz.ans) }); set('ml-bigfive', r.slice(-12)); st.quiz = null; ev('quiz_done'); } return render(); }
    if (a === 'day') { close(); try { window.__ml && window.__ml.go ? window.__ml.go('ch-matrix-sub') : (location.hash = '#ch-matrix-sub'); } catch (x) {} }
  }
  function open(tab) {
    style();
    if (!root) { root = document.createElement('div'); root.id = 'mlp'; root.setAttribute('role', 'dialog'); root.setAttribute('aria-label', 'Мой прогресс'); root.addEventListener('click', onClick); document.body.appendChild(root); }
    st.tab = tab || 'week'; st.ch = 0; st.sel = null; st.anim = true; st.animNext = true;
    document.documentElement.style.overflow = 'hidden';
    render(); requestAnimationFrame(function () { root && root.classList.add('on'); });
    ev('open');
  }
  // ---------- вход: плашка на Профиле и в Дневнике
  var pill = null;
  function scr() { return String(location.hash || '').replace(/^#/, '').split(/[/?]/)[0]; }
  function tickPill() {
    var on = (scr() === 'sg-profile' || scr() === 'sg-diary') && !root;
    if (on && !pill) {
      style(); pill = document.createElement('button'); pill.type = 'button'; pill.id = 'mlp-pill';
      pill.setAttribute('style', 'position:fixed;left:50%;transform:translateX(-50%);bottom:calc(96px + env(safe-area-inset-bottom));z-index:30;display:flex;align-items:center;gap:10px;min-height:48px;padding:0 20px 0 8px;border-radius:999px;border:1px solid rgba(255,255,255,.35);background:rgba(20,24,28,.72);backdrop-filter:blur(18px);-webkit-backdrop-filter:blur(18px);color:#F2F3F4;font:500 14px Geologica,Geist,sans-serif;box-shadow:inset 0 1px 1px rgba(255,255,255,.35),0 12px 30px rgba(0,0,0,.45);cursor:pointer');
      pill.innerHTML = '<span style="width:32px;height:32px;border-radius:50%;background:radial-gradient(circle at 35% 30%,#FFFFFF,#7FEAF4 55%,rgba(0,140,160,.85));box-shadow:0 0 14px rgba(127,234,244,.55)"></span>Мой прогресс';
      pill.onclick = function () { open('week'); };
      document.body.appendChild(pill);
    } else if (!on && pill) { pill.remove(); pill = null; }
  }
  setInterval(tickPill, 700);
  window.addEventListener('hashchange', function () { if (root) close(); tickPill(); });
  window.MLProgress = { open: open, close: close };
})();
