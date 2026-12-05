// MindLab: слой Telegram Mini App.
// Подключается в index.html до app.js. Вне Телеграма (обычный браузер) просто запускает приложение.
// 1) Сообщает Телеграму, что приложение готово, разворачивает его на весь экран, красит шапку.
// 2) Синхронизирует данные человека (ml-*) с облачным хранилищем Телеграма,
//    чтобы дневник, стек и прогресс не пропадали и были одинаковыми на телефоне и компьютере.
// 3) Ссылки на t.me открывает внутри Телеграма, остальные — во встроенном браузере.
// 4) Показывает системную кнопку «Назад» Телеграма на внутренних экранах.
(function () {
  var W = window.Telegram && window.Telegram.WebApp;
  var inTg = !!(W && W.initData);
  window.MLTg = { inTg: inTg };

  function boot() {
    if (window.__mlBooted) return;
    window.__mlBooted = true;
    var s = document.createElement('script');
    s.src = 'app.js?v=' + (window.ML_BUILD || '1');
    document.body.appendChild(s);
  }

  if (!inTg) { boot(); return; }

  // ——— оформление ———
  try { W.ready(); } catch (e) {}
  try { W.expand(); } catch (e) {}
  try { W.setHeaderColor('#0D0F12'); } catch (e) {}
  try { W.setBackgroundColor('#0D0F12'); } catch (e) {}
  try { W.setBottomBarColor && W.setBottomBarColor('#0D0F12'); } catch (e) {}
  // чтобы свайп вниз при прокрутке не закрывал приложение
  try { W.disableVerticalSwipes && W.disableVerticalSwipes(); } catch (e) {}
  // случайный выход посреди курса/игры — переспросить
  try { W.enableClosingConfirmation && W.enableClosingConfirmation(); } catch (e) {}

  // ——— облачное хранилище ———
  // Ограничения Телеграма: ключ до 128 символов (A-Z a-z 0-9 _ -), значение до 4096 символов, до 1024 ключей.
  // Длинные значения режем на части: <ключ>~n хранит число частей, <ключ>~0..n-1 — сами части.
  var CS = W.CloudStorage;
  var cloudOK = !!(CS && W.isVersionAtLeast && W.isVersionAtLeast('6.9'));
  var PART = 4000;
  var ls = window.localStorage;
  var origSet = Storage.prototype.setItem, origRemove = Storage.prototype.removeItem;

  function synced(k) { return typeof k === 'string' && k.indexOf('ml-') === 0; }
  function ck(k) { // имя ключа в облаке
    var out = '';
    for (var i = 0; i < k.length; i++) {
      var c = k[i];
      out += /[A-Za-z0-9_-]/.test(c) ? c : '_' + c.charCodeAt(0).toString(16) + '_';
    }
    return out.slice(0, 100);
  }
  function unck(c) { return c.replace(/_([0-9a-f]+)_/g, function (_, h) { return String.fromCharCode(parseInt(h, 16)); }); }

  var queue = {}, timer = null;
  function flush() {
    timer = null;
    var q = queue; queue = {};
    Object.keys(q).forEach(function (k) { push(k, q[k]); });
  }
  function push(k, v) {
    var base = ck(k);
    try {
      if (v === null) {
        CS.getItem(base + '~n', function (err, n) {
          n = parseInt(n, 10) || 0;
          var keys = [base, base + '~n'];
          for (var i = 0; i < n; i++) keys.push(base + '~' + i);
          CS.removeItems(keys);
        });
      } else if (v.length <= PART) {
        CS.setItem(base, v);
        CS.removeItem(base + '~n');
      } else {
        var parts = Math.ceil(v.length / PART);
        for (var i = 0; i < parts; i++) CS.setItem(base + '~' + i, v.slice(i * PART, (i + 1) * PART));
        CS.setItem(base + '~n', String(parts));
        CS.removeItem(base);
      }
    } catch (e) {}
  }
  function schedule(k, v) {
    queue[k] = v;
    if (!timer) timer = setTimeout(flush, 800);
  }

  if (cloudOK) {
    Storage.prototype.setItem = function (k, v) {
      origSet.call(this, k, v);
      if (this === ls && synced(k)) schedule(k, String(v));
    };
    Storage.prototype.removeItem = function (k) {
      origRemove.call(this, k);
      if (this === ls && synced(k)) schedule(k, null);
    };
    // перед закрытием дописать то, что ещё в очереди
    try { W.onEvent('viewportChanged', function () { if (timer) { clearTimeout(timer); flush(); } }); } catch (e) {}
    document.addEventListener('visibilitychange', function () { if (document.hidden && timer) { clearTimeout(timer); flush(); } });
  }

  // При запуске подтягиваем данные из облака (облако главнее: туда уходит каждая запись).
  // Если Телеграм не ответил за 2,5 с — запускаемся с тем, что есть на устройстве.
  function restore(done) {
    if (!cloudOK) return done();
    var finished = false;
    var t = setTimeout(function () { if (!finished) { finished = true; done(); } }, 2500);
    function end() { if (!finished) { finished = true; clearTimeout(t); done(); } }
    try {
      CS.getKeys(function (err, keys) {
        if (err || !keys || !keys.length) return end();
        CS.getItems(keys, function (err2, vals) {
          if (err2 || !vals) return end();
          keys.forEach(function (c) {
            if (c.indexOf('~') !== -1) return;
            var v = vals[c];
            if (typeof v === 'string' && v !== '') origSet.call(ls, unck(c), v);
          });
          keys.forEach(function (c) {
            var m = /^(.*)~n$/.exec(c);
            if (!m) return;
            var n = parseInt(vals[c], 10) || 0, s = '', ok = true;
            for (var i = 0; i < n; i++) { var p = vals[m[1] + '~' + i]; if (typeof p !== 'string') { ok = false; break; } s += p; }
            if (ok && n) origSet.call(ls, unck(m[1]), s);
          });
          end();
        });
      });
    } catch (e) { end(); }
  }

  // ——— ссылки ———
  document.addEventListener('click', function (e) {
    if (e.defaultPrevented) return; // ссылку уже обработало само приложение (через window.open)
    var a = e.target && e.target.closest ? e.target.closest('a[href]') : null;
    if (!a) return;
    var href = a.getAttribute('href') || '';
    if (/^(https?:\/\/)?(t\.me|telegram\.me)\//i.test(href)) {
      e.preventDefault();
      try { W.openTelegramLink(/^https?:/i.test(href) ? href : 'https://' + href); } catch (err) { location.href = href; }
    } else if (/^https?:\/\//i.test(href)) {
      e.preventDefault();
      try { W.openLink(href); } catch (err) { window.open(href, '_blank'); }
    }
  }, false);
  var origOpen = window.open;
  window.open = function (u) {
    if (typeof u === 'string' && /^(https?:\/\/)?(t\.me|telegram\.me)\//i.test(u)) { try { W.openTelegramLink(u); return null; } catch (e) {} }
    if (typeof u === 'string' && /^https?:\/\//i.test(u)) { try { W.openLink(u); return null; } catch (e) {} }
    return origOpen.apply(window, arguments);
  };

  // ——— системная кнопка «Назад» ———
  var ROOT = { 'sg-home': 1, 'ch-matrix-sub': 1, 'day1': 1, 'sg-catalog': 1, 'sg-profile': 1, 'sg-diary': 1, 'sg-know': 1, 'menu-setup': 1, 'onboarding': 1, 'help-intro': 1, '': 1 };
  var moved = false; // были ли переходы внутри приложения (есть ли куда возвращаться по истории)
  function cur() { return decodeURIComponent(location.hash.replace(/^#\/?/, '')); }
  function syncBack() {
    try { if (!ROOT[cur()]) W.BackButton.show(); else W.BackButton.hide(); } catch (e) {}
  }
  window.addEventListener('hashchange', function () { moved = true; syncBack(); });
  try {
    W.BackButton.onClick(function () {
      if (moved && history.length > 1) history.back(); else location.hash = 'sg-home';
    });
  } catch (e) {}

  // ——— напоминания через бота ———
  // Экраны «Напоминания» и «Запас капсул» в APK ставили уведомления телефона.
  // В Mini App то же расписание уходит на сервер, и в нужное время пишет бот.
  var API = window.ML_API || 'https://mindlab-bot.dzen8814.workers.dev';
  var GO_BY_ID = { 101: 'sg-home', 102: 'sg-home', 103: 'sg-home', 104: 'sg-home', 201: 'sg-diary', 202: 'ch-matrix-sub', 400: 'ch-matrix-sub' };
  function goById(id) { return GO_BY_ID[id] || (id >= 300 && id < 400 ? 'bio-stock' : 'sg-home'); }
  function askWrite() {
    return new Promise(function (res) {
      try {
        if (!W.requestWriteAccess) return res(true);
        W.requestWriteAccess(function (ok) { res(!!ok); });
      } catch (e) { res(true); }
    });
  }
  window.MLTgRem = function (kind, list) {
    list = Array.isArray(list) ? list : [];
    var pre = list.length ? askWrite() : Promise.resolve(true);
    return pre.then(function (allowed) {
      if (!allowed) return { ok: false, reason: 'denied' };
      var tz = 'UTC';
      try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'; } catch (e) {}
      return fetch(API + '/api/reminders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          initData: W.initData, kind: kind, tz: tz,
          list: list.map(function (r) { return { id: r.id, title: r.title, body: r.body, h: r.h, m: r.m, at: r.at, go: goById(r.id) }; })
        })
      }).then(function (r) { return r.json(); })
        .then(function (j) { return j && j.ok ? { ok: true } : { ok: false, reason: 'error' }; })
        .catch(function () { return { ok: false, reason: 'error' }; });
    });
  };

  // ——— подсказка «как свернуть» (один раз, только на телефоне) ———
  // Показывается на одной из главных вкладок, когда уже выбран режим, нет заставки
  // и не висит облачко-знакомство Платона. Отметка ml-tg-swipe уходит в облако, поэтому
  // на другом телефоне того же человека подсказка не повторится.
  var MOBILE = { ios: 1, android: 1, android_x: 1 };
  var TABS = { 'sg-home': 1, 'sg-catalog': 1, 'sg-diary': 1, 'sg-know': 1, 'sg-profile': 1, 'ch-matrix-sub': 1, 'day1': 1 };
  var swipeT = 0;
  // ——— «спокойный момент» для подсказок (Биохакер 4.12): не наваливать окна на новичка ———
  // Подсказки показываются, когда закончено вступление, нет пузыря Платона и человек уже сделал
  // что-то полезное (схема, дневник, тест) или прошёл хотя бы 4 экрана.
  var navN = 0;
  window.addEventListener('hashchange', function () { navN++; });
  window.MLCalm = function () {
    if (window.__mlSplash || document.getElementById('ml-bi')) return false;
    if (window.MLBioIntroPending && window.MLBioIntroPending()) return false;
    var hello = document.getElementById('ml-lab-hello');
    if (hello && hello.classList.contains('on')) return false;
    var ls3 = window.localStorage, useful = false;
    try {
      var st = JSON.parse(ls3.getItem('ml-stack') || 'null');
      var di = JSON.parse(ls3.getItem('ml-diary') || 'null');
      useful = !!(st && st.inDay) || !!(di && Object.keys(di).length) || !!ls3.getItem('ml-react') || !!ls3.getItem('ml-onb-done');
    } catch (e) {}
    return useful || navN >= 4;
  };

  function swipeHint() {
    clearTimeout(swipeT);
    if (!MOBILE[W.platform]) return;
    var ls2 = window.localStorage;
    try { if (ls2.getItem('ml-tg-swipe') || !ls2.getItem('ml-mode')) return; } catch (e) { return; }
    if (!TABS[cur()]) return;
    swipeT = setTimeout(function () {
      if (window.__mlSplash || !TABS[cur()]) return;
      if (window.MLCalm && !window.MLCalm()) { swipeT = setTimeout(swipeHint, 4000); return; }
      var hello = document.getElementById('ml-lab-hello');
      if ((hello && hello.classList.contains('on')) || document.getElementById('ml-stats-sheet')) { swipeT = setTimeout(swipeHint, 4000); return; }
      try { ls2.setItem('ml-tg-swipe', '1'); } catch (e) {}
      var st = document.createElement('style');
      st.textContent = "#ml-swipe{position:fixed;left:50%;top:10px;z-index:40;width:min(340px,calc(100vw - 24px));box-sizing:border-box;padding:14px 16px 12px;background:#F2F3F4;color:#0D0F12;border-radius:18px;box-shadow:0 14px 36px rgba(0,0,0,.55),0 0 0 1px rgba(0,209,230,.35);font:400 13.5px/1.45 'Geist',sans-serif;opacity:0;translate:-50% -16px;transition:opacity .45s,translate .55s cubic-bezier(.16,1,.3,1)}" +
        "#ml-swipe.on{opacity:1;translate:-50% 0}#ml-swipe .sw-top{display:flex;gap:12px;align-items:flex-start}" +
        "#ml-swipe .sw-ic{flex:none;width:34px;height:34px;border-radius:50%;background:#0D0F12;display:flex;align-items:center;justify-content:center}" +
        "#ml-swipe .sw-ic svg{animation:swDn 1.6s cubic-bezier(.45,0,.55,1) infinite}@keyframes swDn{0%,100%{transform:translateY(-3px);opacity:.55}50%{transform:translateY(3px);opacity:1}}" +
        "#ml-swipe .sw-h{font-weight:600;font-size:15px;line-height:1.3}#ml-swipe .sw-t{margin-top:4px;color:#3A3F45;font-size:13px}" +
        "#ml-swipe .sw-ok{display:block;margin:12px 0 0 auto;min-height:36px;padding:0 18px;border:0;border-radius:999px;background:#0D0F12;color:#F2F3F4;font:500 11px 'Geist Mono',monospace;letter-spacing:.1em;text-transform:uppercase}" +
        "@media (prefers-reduced-motion:reduce){#ml-swipe,#ml-swipe .sw-ic svg{transition:none;animation:none}}";
      document.head.appendChild(st);
      var box = document.createElement('div');
      box.id = 'ml-swipe'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', 'Как свернуть MindLab');
      box.innerHTML = '<div class="sw-top"><span class="sw-ic"><svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 5l5 5 5-5" fill="none" stroke="#00D1E6" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></span>' +
        '<div><div class="sw-h">Нужно ответить в чате? Сверни MindLab</div>' +
        '<div class="sw-t">Потяни вниз верхнюю полоску с названием MindLab. Приложение спрячется в панель внизу экрана, а потом откроется там же, где ты остановился.</div></div></div>' +
        '<button class="sw-ok" type="button">Понятно</button>';
      document.body.appendChild(box);
      var hide = function () { box.classList.remove('on'); setTimeout(function () { if (box.parentNode) box.parentNode.removeChild(box); }, 600); };
      box.querySelector('.sw-ok').addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); hide(); });
      requestAnimationFrame(function () { requestAnimationFrame(function () { box.classList.add('on'); }); });
      setTimeout(hide, 15000);
    }, 2500);
  }
  window.addEventListener('hashchange', swipeHint);
  window.addEventListener('ml-splash-done', function () { setTimeout(swipeHint, 800); });

  // ——— кнопка «Ярлык на главный экран» в Профиле ———
  // Телеграм сам знает, стоит ли уже ярлык и умеет ли его телефон. Кнопка видна, только если ярлыка нет.
  var homeStatus = null; // 'missed' | 'unknown' | 'added' | 'unsupported'
  var homeOk = !!(W.addToHomeScreen && W.checkHomeScreenStatus && W.isVersionAtLeast && W.isVersionAtLeast('8.0'));
  function homeCheck(cb) {
    if (!homeOk) return cb('unsupported');
    if (homeStatus) return cb(homeStatus);
    try { W.checkHomeScreenStatus(function (s) { homeStatus = s || 'unknown'; cb(homeStatus); }); } catch (e) { cb('unsupported'); }
  }
  var HOME_ICON = '<svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" style="flex:none"><rect x="4" y="3" width="16" height="18" rx="3" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M12 8v7M8.5 11.5h7" fill="none" stroke="#00D1E6" stroke-width="1.8" stroke-linecap="round"/></svg>';
  function homeRow() {
    if (cur() !== 'sg-profile') return;
    var scroll = document.querySelector('#app .ml-scroll');
    if (!scroll || scroll.querySelector('#ml-home-row')) return;
    var rows = scroll.querySelectorAll(':scope > a.ol');
    if (!rows.length) return;
    var row = rows[0].cloneNode(false); // та же форма и отступы, что у «Мой заказ»
    row.id = 'ml-home-row';
    row.setAttribute('href', '#');
    row.removeAttribute('target');
    row.innerHTML = HOME_ICON + '<span>Ярлык MindLab на главный экран</span>';
    row.style.marginBottom = '72px'; // чтобы кнопка Платона не закрывала строку внизу прокрутки
    row.addEventListener('click', function (e) {
      e.preventDefault(); e.stopPropagation();
      try { W.addToHomeScreen(); } catch (err) {}
    });
    var last = rows[rows.length - 1];
    if (last.nextSibling) scroll.insertBefore(row, last.nextSibling); else scroll.appendChild(row);
  }
  // Карточка на Главной: сразу под большим блоком дня, видна без прокрутки. Исчезает, когда ярлык поставлен.
  var CARD_CSS = "@keyframes mlHcIn{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}#ml-home-card{animation:mlHcIn .55s cubic-bezier(.16,1,.3,1) both}" +
    "#ml-home-card .hc-ic svg rect{animation:mlHcGl 2.4s ease-in-out infinite}@keyframes mlHcGl{0%,100%{filter:drop-shadow(0 0 2px rgba(0,209,230,.3))}50%{filter:drop-shadow(0 0 8px rgba(0,209,230,.8))}}" +
    "#ml-home-card .hc-go{flex:none;min-height:34px;padding:0 14px;border-radius:999px;background:#00D1E6;color:#0D0F12;font:500 10.5px 'Geist Mono',monospace;letter-spacing:.1em;text-transform:uppercase;display:flex;align-items:center}" +
    "@media (prefers-reduced-motion:reduce){#ml-home-card,#ml-home-card .hc-ic svg rect{animation:none}}";
  var cssOn = false;
  function homeCard() {
    if (cur() !== 'sg-home') return;
    var scroll = document.querySelector('#app .ml-scroll');
    if (!scroll || !scroll.firstElementChild) return;
    var anchor = scroll.querySelector(':scope > .ml-hero') || scroll.firstElementChild;
    var card = document.getElementById('ml-home-card');
    if (card && card.previousElementSibling === anchor) return;
    if (!cssOn) { var st = document.createElement('style'); st.textContent = CARD_CSS; document.head.appendChild(st); cssOn = true; }
    if (!card) {
      card = document.createElement('a');
      card.id = 'ml-home-card'; card.href = '#';
      card.setAttribute('aria-label', 'Поставить MindLab на главный экран телефона');
      card.style.cssText = 'position:relative;margin:12px 22px 0;text-decoration:none;color:#E6E8EA;' +
        'background:radial-gradient(circle at 0% 100%,rgba(0,209,230,.22) 0%,rgba(0,0,0,0) 55%),linear-gradient(rgba(255,255,255,.067) 0%,rgba(255,255,255,.02) 100%);' +
        'border:1px solid rgba(0,209,230,.35);box-shadow:rgba(255,255,255,.06) 0 1px 0 inset,rgba(0,0,0,.8) 0 18px 40px -18px;border-radius:20px;' +
        'padding:12px 14px 12px 16px;display:flex;align-items:center;gap:14px;overflow:hidden;-webkit-tap-highlight-color:transparent';
      card.innerHTML = '<span class="hc-ic" aria-hidden="true" style="flex:none;width:40px;height:40px;display:flex;align-items:center;justify-content:center">' +
        '<svg width="30" height="34" viewBox="0 0 30 34"><rect x="5" y="1.5" width="20" height="31" rx="4.5" fill="none" stroke="#00D1E6" stroke-width="1.8"/><path d="M15 11v10M10 16h10" stroke="#F2F3F4" stroke-width="2" stroke-linecap="round"/></svg></span>' +
        '<span style="flex:1;display:flex;flex-direction:column;gap:3px"><span style="font-size:15px">MindLab на экране телефона</span>' +
        '<span style="font-size:12px;line-height:1.4;color:#979CA5">Открывается в одно касание, как обычное приложение</span></span>' +
        '<span class="hc-go">Добавить</span>';
      card.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); try { W.addToHomeScreen(); } catch (err) {} });
    }
    anchor.parentNode.insertBefore(card, anchor.nextSibling);
  }
  var homeObs = null;
  function homeEnsure() { if (homeStatus === 'missed' || homeStatus === 'missing' || homeStatus === 'unknown') { homeRow(); homeCard(); } }
  function homeSync() {
    var c = cur();
    if (c !== 'sg-profile' && c !== 'sg-home') { if (homeObs) { homeObs.disconnect(); homeObs = null; } return; }
    homeCheck(function (s) {
      if (s !== 'missed' && s !== 'missing' && s !== 'unknown') return;
      setTimeout(homeEnsure, 50);
      if (!homeObs) {
        var app = document.getElementById('app');
        homeObs = new MutationObserver(homeEnsure);
        if (app) homeObs.observe(app, { childList: true, subtree: true });
      }
    });
  }
  // одна техническая отметка за запуск: платформа, версия Телеграма, ответ про ярлык
  setTimeout(function () {
    homeCheck(function (st) {
      try {
        fetch(API + '/api/diag', { method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ initData: W.initData, platform: W.platform, version: W.version, home: st + (W.addToHomeScreen ? '' : '/nofn'), build: window.ML_BUILD || '' }) }).catch(function () {});
      } catch (e) {}
    });
  }, 3000);
  try {
    W.onEvent('homeScreenAdded', function () {
      homeStatus = 'added';
      ['ml-home-row', 'ml-home-card'].forEach(function (id) { var r = document.getElementById(id); if (r && r.parentNode) r.parentNode.removeChild(r); });
    });
  } catch (e) {}
  window.addEventListener('hashchange', homeSync);


  // ——— отметки приёма из бота (кнопка «✓ Принял» в напоминании) ———
  // При запуске и при возврате в приложение: отдаём серверу дни со своими отметками (для серии
  // в заметке Платона) и забираем отметки, сделанные в боте, новее прошлой синхронизации.
  // Снятая в приложении отметка назад не вернётся: сервер отдаёт только то, что новее ml-tk-since.
  function takenSync(done) {
    var fin = false;
    function end(ch) { if (!fin) { fin = true; done && done(ch); } }
    setTimeout(function () { end(false); }, 1500);
    try {
      var tk = JSON.parse(ls.getItem('ml-taken') || '{}') || {};
      var since = Number(ls.getItem('ml-tk-since') || 0) || 0;
      var days = Object.keys(tk).filter(function (d) { return tk[d] && Object.keys(tk[d]).length; }).slice(-30);
      fetch(API + '/api/taken', { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ initData: W.initData, since: since, days: days }) })
        .then(function (r) { return r.json(); })
        .then(function (j) {
          if (!j || !j.ok) return end(false);
          var rows = Array.isArray(j.rows) ? j.rows : [], ch = false, cur2 = JSON.parse(ls.getItem('ml-taken') || '{}') || {};
          rows.forEach(function (x) {
            if (!x || !/^\d{4}-\d{1,2}-\d{1,2}$/.test(x.day) || !/^[fbln]$/.test(x.slot)) return;
            cur2[x.day] = cur2[x.day] || {};
            if (!cur2[x.day][x.slot]) { cur2[x.day][x.slot] = String(x.hm || '').slice(0, 5) || '00:00'; ch = true; }
            if (x.at > since) since = x.at;
          });
          if (ch) ls.setItem('ml-taken', JSON.stringify(cur2));
          if (rows.length) ls.setItem('ml-tk-since', String(since));
          end(ch);
        })
        .catch(function () { end(false); });
    } catch (e) { end(false); }
  }
  document.addEventListener('visibilitychange', function () {
    if (document.hidden || !window.__mlBooted) return;
    takenSync(function (ch) {
      if (!ch) return;
      var c = cur();
      // перерисовать экран, где видны отметки
      if (c === 'sg-home' || c === 'stack-builder' || c === 'sg-diary') { try { window.dispatchEvent(new HashChangeEvent('hashchange')); } catch (e) {} }
    });
  });

  restore(function () { takenSync(function () { boot(); setTimeout(syncBack, 300); setTimeout(swipeHint, 1500); setTimeout(homeSync, 600); }); });
})();
