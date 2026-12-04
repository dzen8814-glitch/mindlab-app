// MindLab: анонимная статистика в Telegram Mini App (Яндекс Метрика).
// В APK статистику ведёт AppMetrica (src/stats.js внутри app.js). В Mini App нативного плагина нет,
// поэтому stats.js там ничего не отправляет. Этот файл берёт его события и отправляет их в Метрику.
//
// Правила те же, что в APK:
// - счётчик Метрики загружается только после согласия человека (ml-stats = 'yes');
// - до ответа события копятся только в памяти (до 80) и уходят, если человек нажал «Помочь»;
// - уходят факты действий: экран, шаг, «дневник заполнен», «игра сыграна»;
// - не уходят: имя, Telegram ID, оценки дневника, ответы анкеты, ответы Платона.
// Отдельно (тоже только после согласия, без имени и Telegram ID) на наш сервер уходят тексты вопросов,
// которые человек написал Платону сам, и как Платон ответил (по базе, ИИ или не понял), а также вопросы,
// на которые человек сказал «не то». По ним Платона доучиваем. Нажатия на готовые вопросы-кнопки не уходят.
//
// Источник (какой пост или рилс привёл человека): ссылка вида t.me/mindlab_store_bot?startapp=<метка>,
// метка уходит в Метрику как utm_campaign первого экрана.
(function () {
  var COUNTER = 114839246; // номер счётчика «MindLab Mini App» в Метрике (аккаунт SvyatDzen)
  var API = window.ML_API || 'https://mindlab-bot.dzen8814.workers.dev';
  var BASE = 'https://dzen8814-glitch.github.io/mindlab-app/';

  var W = window.Telegram && window.Telegram.WebApp;
  if (!(W && W.initData)) return; // вне Телеграма (просмотр в браузере) статистика не ведётся

  var ls = window.localStorage;
  var lsGet = function (k) { try { return ls.getItem(k); } catch (e) { return null; } };
  var jget = function (s) { try { return JSON.parse(s); } catch (e) { return null; } };
  var mode = function () { var m = lsGet('ml-mode'); return m === 'bio' ? 'Биохакер' : m === 'help' ? 'Помощник' : 'не выбран'; };
  var today = function () { var d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); };
  var cur = function () { return decodeURIComponent(location.hash.replace(/^#\/?/, '')) || 'start'; };
  var unsafe = W.initDataUnsafe || {};
  var source = String(unsafe.start_param || '').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 64) || 'direct';

  // ——— Метрика ———
  var on = false, loaded = false, firstHit = true;
  var buf = []; // до согласия: ['hit'|'goal', ...]
  function ym() { if (window.ym) window.ym.apply(null, arguments); }
  function load() {
    if (loaded || !COUNTER) return;
    loaded = true;
    window.ym = window.ym || function () { (window.ym.a = window.ym.a || []).push(arguments); };
    window.ym.l = +new Date();
    var s = document.createElement('script');
    s.async = true; s.src = 'https://mc.yandex.ru/metrika/tag.js';
    document.head.appendChild(s);
    ym(COUNTER, 'init', {
      defer: true, // экраны отправляем сами
      clickmap: false, trackLinks: false, webvisor: false, // без записи экрана: на нём дневник и переписка
      accurateTrackBounce: true, trackHash: false,
      params: { приложение: 'Mini App', сборка: window.ML_BUILD || '' },
      userParams: { платформа: W.platform || '', 'версия Telegram': W.version || '', источник: source },
    });
  }
  function doHit(path, title, m) {
    var url = BASE + '#' + path;
    if (firstHit) {
      firstHit = false;
      url = BASE + '?utm_source=telegram&utm_medium=miniapp&utm_campaign=' + encodeURIComponent(source) + '#' + path;
    }
    ym(COUNTER, 'hit', url, { title: title, params: { режим: m || mode() } });
  }
  function doGoal(id, name, params) {
    var p = {}; p[name] = Object.assign({ режим: mode() }, params || {});
    ym(COUNTER, 'reachGoal', id, { события: p });
  }
  function hit(path, title) {
    if (on) doHit(path, title);
    else if (!lsGet('ml-stats') && buf.length < 80) buf.push(['hit', path, title, mode()]);
  }
  function goal(id, name, params) {
    if (on) doGoal(id, name, params);
    else if (!lsGet('ml-stats') && buf.length < 80) buf.push(['goal', id, name, Object.assign({ режим: mode() }, params || {})]);
  }
  function start() {
    if (on || !COUNTER) return;
    load(); on = true;
    var q = buf; buf = [];
    q.forEach(function (x) { if (x[0] === 'hit') doHit(x[1], x[2], x[3]); else doGoal(x[1], x[2], x[3]); });
    doGoal('stats_on', 'Статистика включена');
    sendMiss(true);
    sendAsked(true);
  }
  function stop() {
    buf = [];
    if (on) { doGoal('stats_off', 'Статистика выключена'); on = false; }
    // Метрика уже загружена: дальше просто ничего не отправляем
  }

  // ——— события stats.js (одинаковые названия с AppMetrica) → цели Метрики ———
  var GOALS = {
    'Режим выбран': 'mode_chosen', 'Концепция пройдена': 'concept_done', 'Четыре инструмента пройдены': 'tools_done',
    'Анкета пройдена': 'onb_done', 'Дневник: запись за день': 'diary_day', 'Тест реакции пройден': 'react_done',
    'Игра сыграна': 'game_played', 'Приём отмечен': 'dose_marked', 'Шаг дня отмечен': 'day_step',
    'Вопрос Лаборанту': 'platon_q', 'Товар в корзине': 'cart_add', 'Переход в Telegram': 'tg_link',
    'Медитация начата': 'med_start', 'Медитация на паузе или прервана': 'med_stop', 'Медитация закончена': 'med_done',
  };
  var NAMES = { 'Вопрос Лаборанту': 'Вопрос Платону' };
  var screenId = '';
  function fromStats(name, params) {
    name = String(name || '');
    if (/^Статистика (включена|выключена)$/.test(name)) return;
    if (name.indexOf('Экран · ') === 0) { hit(screenId || cur(), name.slice(8)); return; }
    var st = / · шаг (\d+)$/.exec(name);
    if (st) { hit((screenId || cur()) + '/шаг-' + st[1], name); return; }
    var p = Object.assign({}, params || {}); delete p['режим'];
    goal(GOALS[name] || 'other', NAMES[name] || name, p);
  }
  // stats.js кладёт каждое событие в MLStats.log, даже когда сам ничего не отправляет
  function hook(S) {
    if (!S || S.__tg) return S;
    S.__tg = true;
    S.native = true; // показать переключатель «Анонимная статистика» в Профиле
    // app.js запускается после того, как tg.js подтянул данные из облака Телеграма: согласие могло прийти оттуда
    if (lsGet('ml-stats') === 'yes') setTimeout(start, 0);
    var oScreen = S.screen;
    S.screen = function (name) { screenId = name; return oScreen.apply(S, arguments); };
    if (S.log && S.log.push) {
      var oPush = S.log.push;
      S.log.push = function (x) { try { if (x) fromStats(x[0], x[1]); } catch (e) {} return oPush.apply(this, arguments); };
    }
    return S;
  }
  var _S;
  try {
    Object.defineProperty(window, 'MLStats', { configurable: true, get: function () { return _S; }, set: function (v) { _S = hook(v); } });
  } catch (e) {}

  // ——— действия, которые в APK отслеживает stats.js через память телефона (в вебе он этого не делает) ———
  var GAMES = { schulte: 'Таблица Шульте', stroop: 'Цвет или слово', switch: 'Цена переключения', time: 'Чувство времени' };
  var TAKEN = { f: 'подъём', b: 'завтрак', l: 'обед', n: 'вечер' };
  function stepDone(o, n, track) {
    var a = jget(o) || {}, b = jget(n) || {}, added = 0;
    (function walk(x, y) {
      if (y && typeof y === 'object') { for (var k in y) walk(x && typeof x === 'object' ? x[k] : undefined, y[k]); return; }
      if (y && !x) added++;
    })(a, b);
    return added ? [['Шаг дня отмечен', { трек: track }]] : [];
  }
  var WATCH = {
    'ml-mode': function (o, n) { return n && n !== o ? [['Режим выбран', { выбор: n === 'bio' ? 'Биохакер' : 'Помощник', смена: o ? 'да' : 'нет' }]] : []; },
    'ml-concept': function (o, n) { return n && !o ? [['Концепция пройдена']] : []; },
    'ml-tools': function (o, n) { return n && !o ? [['Четыре инструмента пройдены']] : []; },
    'ml-onb-done': function (o, n) { return n && !o ? [['Анкета пройдена']] : []; },
    'ml-diary': function (o, n) {
      var ka = Object.keys(jget(o) || {}).length, kb = Object.keys(jget(n) || {}).length;
      return kb > ka ? [['Дневник: запись за день', { 'дней в дневнике': kb }]] : [];
    },
    'ml-react': function (o, n) { return n !== o ? [['Тест реакции пройден']] : []; },
    'ml-games': function (o, n) {
      var a = jget(o) || {}, b = jget(n) || {}, len = function (v) { return Array.isArray(v) ? v.length : 0; };
      return Object.keys(b).filter(function (g) { return JSON.stringify(a[g]) !== JSON.stringify(b[g]) && len(b[g]) >= len(a[g]); })
        .map(function (g) { return ['Игра сыграна', { игра: GAMES[g] || g }]; });
    },
    'ml-taken': function (o, n) {
      var a = (jget(o) || {})[today()] || {}, b = (jget(n) || {})[today()] || {};
      return Object.keys(b).filter(function (k) { return !a[k]; }).map(function (k) { return ['Приём отмечен', { приём: TAKEN[k] || k }]; });
    },
    'ml-step-general': function (o, n) { return stepDone(o, n, 'общий курс'); },
    'ml-step-focus': function (o, n) { return stepDone(o, n, 'Фокус'); },
    'ml-lab-log': function (o, n) {
      var mine = function (s) { var v = jget(s); return v && Array.isArray(v.msgs) ? v.msgs.filter(function (m) { return m && m.who !== 'lab'; }) : []; };
      var a = mine(o), b = mine(n);
      var last = function (m) { return m.length ? JSON.stringify(m[m.length - 1]) : ''; };
      return b.length > a.length || (b.length && last(b) !== last(a)) ? [['Вопрос Лаборанту']] : [];
    },
    'ml-cart': function (o, n) {
      var a = jget(o) || {}, b = jget(n) || {};
      if (typeof b !== 'object' || Array.isArray(b)) return [];
      return Object.keys(b).filter(function (k) { return (+b[k] || 0) > (+a[k] || 0); }).map(function (k) { return ['Товар в корзине', { товар: k }]; });
    },
    'ml-stats': function (o, n) { if (n === 'yes') start(); else if (n === 'no') stop(); return []; },
    'ml-lab-miss': function () { setTimeout(sendMiss, 300); return []; },
    'mlq-asked': function () { setTimeout(sendAsked, 300); return []; },
  };
  var origSet = Storage.prototype.setItem;
  Storage.prototype.setItem = function (k, v) {
    var watch = this === ls && WATCH[k], old = null;
    if (watch) { try { old = this.getItem(k); } catch (e) {} }
    origSet.call(this, k, v);
    if (watch) { try { WATCH[k](old, String(v)).forEach(function (x) { fromStats(x[0], x[1]); }); } catch (e) {} }
  };

  // ——— вопросы Платону → наш сервер (без имени и Telegram ID) ———
  // Отправляем только записи, появившиеся после согласия; отметка последней отправленной — ml-q-sent / mlq-sent.
  function postQ(items) {
    try {
      fetch(API + '/api/q', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ initData: W.initData, mode: mode(), items: items }),
      }).catch(function () {});
    } catch (e) {}
  }
  function fresh(key, mark, init) {
    if (lsGet('ml-stats') !== 'yes') return [];
    var list = jget(lsGet(key)) || [];
    var sent = +lsGet(mark) || 0;
    if (init && !sent) { origSet.call(ls, mark, String(Date.now())); return []; } // старые вопросы не отправляем
    var out = list.filter(function (x) { return x && +x.t > sent && x.q; }).slice(-10);
    if (out.length) try { ls.setItem(mark, String(Math.max.apply(null, out.map(function (x) { return +x.t; })))); } catch (e) {}
    return out;
  }
  // «Не то» на ответ Платона. Непонятые вопросы теперь приходят из общего списка (sendAsked) с пометкой «не понял».
  function sendMiss(init) {
    var items = fresh('ml-lab-miss', 'ml-q-sent', init).filter(function (x) { return x.wrong; });
    if (items.length) postQ(items.map(function (x) { return { q: String(x.q).slice(0, 200), kind: 'wrong' }; }));
  }
  // Все вопросы, которые человек написал Платону сам; a — как ответил: 'ai', 'miss' или 't:<тема из базы>'.
  function sendAsked(init) {
    var items = fresh('mlq-asked', 'mlq-sent', init);
    if (items.length) postQ(items.map(function (x) { return { q: String(x.q).slice(0, 200), kind: 'ask', a: String(x.a || '').slice(0, 90) }; }));
  }

  // ——— окно согласия (как в APK, текст под Mini App) ———
  var sheet = null, sheetT = 0;
  function consentSheet() {
    if (sheet || lsGet('ml-stats') || !lsGet('ml-mode') || !COUNTER) return;
    if (window.__mlSplash || cur() === 'menu-setup') return;
    if (window.MLCalm && !window.MLCalm()) return; // ждём, пока человек освоится (см. tg.js)
    var hello = document.getElementById('ml-lab-hello');
    if ((hello && hello.classList.contains('on')) || document.getElementById('ml-swipe')) { sheetT = setTimeout(consentSheet, 3000); return; }
    var st = document.createElement('style');
    st.textContent = '#ml-stats-sheet{position:fixed;inset:0;z-index:60;display:flex;align-items:flex-end;justify-content:center;background:rgba(5,7,9,0);transition:background .45s}' +
      '#ml-stats-sheet.on{background:rgba(5,7,9,.62)}' +
      '#ml-stats-sheet .ss-card{width:calc(390px - 28px);margin:0 0 calc(18px + var(--pb,0px));transform-origin:50% 100%;' +
      'background:linear-gradient(180deg,rgba(28,33,39,.97),rgba(16,19,23,.98));border:1px solid rgba(255,255,255,.07);border-radius:26px;' +
      'box-shadow:inset 0 1px 0 rgba(255,255,255,.07),0 30px 60px -20px rgba(0,0,0,.9);padding:24px 22px 18px;color:#E6E8EA;font-family:Geist,sans-serif;' +
      'opacity:0;translate:0 40px;transition:opacity .5s,translate .6s cubic-bezier(.16,1,.3,1)}' +
      '#ml-stats-sheet.on .ss-card{opacity:1;translate:0 0}' +
      '#ml-stats-sheet .ss-k{font-family:"Geist Mono",monospace;font-size:10.5px;letter-spacing:.14em;text-transform:uppercase;color:#00D1E6}' +
      '#ml-stats-sheet h2{margin:10px 0 0;font-size:25px;line-height:1.15;font-weight:600;letter-spacing:-.02em;color:#F5F6F7}' +
      '#ml-stats-sheet h2 b{color:#5FF0FC;font-weight:600;text-shadow:0 0 18px rgba(0,209,230,.55)}' +
      '#ml-stats-sheet p{margin:12px 0 0;font-size:13.5px;line-height:1.5;color:#B4B9C0}' +
      '#ml-stats-sheet .ss-s{font-size:12px;color:#7D828A;margin-top:10px}' +
      '#ml-stats-sheet .ss-b{display:flex;flex-direction:column;gap:8px;margin-top:20px}' +
      '#ml-stats-sheet button{min-height:50px;border-radius:999px;font-family:"Geist Mono",monospace;font-size:12px;letter-spacing:.1em;text-transform:uppercase;cursor:pointer}' +
      '#ml-stats-sheet .ss-y{border:0;background:#F2F3F4;color:#0D0F12}' +
      '#ml-stats-sheet .ss-n{border:1.5px solid rgba(242,243,244,.25);background:transparent;color:#C9CDD2}' +
      '@media (prefers-reduced-motion:reduce){#ml-stats-sheet,#ml-stats-sheet .ss-card{transition:none}}';
    document.head.appendChild(st);
    var el = document.createElement('div');
    el.id = 'ml-stats-sheet';
    el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-labelledby', 'ml-stats-h');
    el.innerHTML = '<div class="ss-card"><div class="ss-k">Один вопрос</div>' +
      '<h2 id="ml-stats-h">Помоги сделать MindLab <b>понятнее</b></h2>' +
      '<p>Приложение будет анонимно отмечать, какие экраны ты открываешь и на каком шаге останавливаешься. Так видно, где людям непонятно, и это место можно переделать.</p>' +
      '<p>Вопросы, которые ты пишешь Платону, тоже уйдут без имени. По ним мы его доучиваем.</p>' +
      '<p class="ss-s">Имя, Telegram-аккаунт, записи дневника и оценки самочувствия к нам не попадают. Выключить можно в любой момент в Профиле.</p>' +
      '<div class="ss-b"><button class="ss-y" type="button">Помочь</button><button class="ss-n" type="button">Не сейчас</button></div></div>';
    var z = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--z')) || 1;
    el.querySelector('.ss-card').style.zoom = String(z);
    var close = function (yes) {
      try { ls.setItem('ml-stats', yes ? 'yes' : 'no'); } catch (e) {}
      el.classList.remove('on');
      setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); sheet = null; }, 500);
    };
    el.querySelector('.ss-y').addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); close(true); });
    el.querySelector('.ss-n').addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); close(false); });
    document.body.appendChild(el);
    sheet = el;
    requestAnimationFrame(function () { requestAnimationFrame(function () { el.classList.add('on'); }); });
  }
  window.addEventListener('hashchange', function () { clearTimeout(sheetT); sheetT = setTimeout(consentSheet, 900); });
  window.addEventListener('ml-splash-done', function () { clearTimeout(sheetT); sheetT = setTimeout(consentSheet, 1500); });
  window.MLTgStats = { sheet: function () { sheet = null; consentSheet(); }, buf: buf, on: function () { return on; } };

  if (lsGet('ml-stats') === 'yes') start();
})();
