;(function () {
  // Помощник: редкие «постики» с фактом о пользе практик (раз в 6 дней, в момент успеха)
  // и эксперимент «разминка → 2 минуты дыхания → разминка» с результатом до и после.
  if (window.MLExp) return;
  var LS = window.localStorage, KEY = 'ml-mposts', EXP = 'ml-exp';
  function get(k) { try { var v = LS.getItem(k); return v ? JSON.parse(v) : null; } catch (e) { try { return LS.getItem(k); } catch (e2) { return null; } } }
  function set(k, v) { try { LS.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function pad(n) { return String(n).padStart(2, '0'); }
  function dp(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function ago(n) { var d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - n); return d; }
  function screen() { return String(location.hash || '').replace(/^#/, '').split(/[/?]/)[0]; }
  function ev(n, a) { try { window.MLStats && window.MLStats.event(n, { a: a }); } catch (e) {} }
  function el(tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }
  function fmt(ms) { return (Math.round(ms / 100) / 10).toFixed(1).replace('.', ',') + ' с'; }

  var POSTS = [
    { id: 'warm', k: 'Зачем разминка', t: 'Разминка как градусник для внимания', p: ['Таблица Шульте быстро показывает, насколько ты собран прямо сейчас: когда внимание рассеяно, время растёт.', 'Поэтому её удобно делать до и после практики. Разница видна в секундах, на твоих собственных цифрах.'], cta: 'exp' },
    { id: 'sigh', k: 'Дыхание · исследование', t: 'Два вдоха и длинный выдох', p: ['В Стэнфорде месяц сравнивали разные дыхательные практики по 5 минут в день. Сильнее всего настроение улучшилось от циклических вздохов: два вдоха носом подряд и медленный выдох ртом.', 'Это та же практика, что стоит в твоём дне.'], cta: 'exp' },
    { id: 'gre', k: 'Медитация · исследование', t: 'Две недели, и мысли реже уплывают', p: ['Студенты две недели занимались короткими практиками внимательности. После этого во время теста они реже отвлекались на посторонние мысли и лучше решали задания на понимание текста.', 'Сильнее всего выиграли те, кто до курса отвлекался чаще других.'], cta: 'exp' },
    { id: 'four', k: 'Медитация · исследование', t: 'Даже четыре коротких занятия', p: ['Новички провели всего четыре занятия медитацией. По сравнению с группой, которая слушала аудиокнигу, у них улучшилась рабочая память, стало меньше усталости и тревоги.', 'Начинать можно с пары минут в день.'], cta: 'exp' },
    { id: 'meta', k: 'Медитация · обзор', t: '47 исследований о тревоге', p: ['В большом обзоре 47 исследований с 3515 участниками программы осознанности умеренно снижали тревогу, и эффект держался через 3–6 месяцев.', 'Это одна из самых изученных практик против стресса.'], cta: 'exp' }
  ];

  // ——— стили
  var css = null;
  function style() {
    if (css) return; css = document.createElement('style');
    css.textContent = '#ml-mp{position:fixed;left:12px;right:12px;bottom:92px;z-index:31;max-width:420px;margin:0 auto;box-sizing:border-box;padding:16px 16px 12px;background:#F2F3F4;color:#0D0F12;border-radius:18px;box-shadow:0 18px 40px rgba(0,0,0,.6),0 0 0 1px rgba(0,209,230,.35);font:400 13.5px/1.5 Geist,sans-serif;opacity:0;translate:0 14px;transition:opacity .45s,translate .5s cubic-bezier(.16,1,.3,1);pointer-events:none}#ml-mp.on{opacity:1;translate:0 0;pointer-events:auto}#ml-mp .mp-k{font:500 10px "Geist Mono",monospace;letter-spacing:.12em;text-transform:uppercase;color:#4A6B72;margin-bottom:6px;padding-right:34px}#ml-mp h3{margin:0 0 6px;font:500 16px/1.3 Geist,sans-serif}#ml-mp p{margin:5px 0}#ml-mp .mp-row{display:flex;gap:8px;margin-top:12px}#ml-mp button{min-height:40px;border-radius:999px;font:500 11px "Geist Mono",monospace;letter-spacing:.08em;text-transform:uppercase;cursor:pointer}#ml-mp .mp-p{flex:1;border:0;background:#0D0F12;color:#F2F3F4}#ml-mp .mp-s{flex:none;padding:0 14px;border:1.5px solid rgba(13,15,18,.3);background:transparent;color:#0D0F12}#ml-mp .mp-x{position:absolute;top:10px;right:10px;width:34px;height:34px;min-height:0;border:0;background:transparent;color:#4A6B72;font:400 20px/1 Geist,sans-serif}'
      + '#ml-ex{position:fixed;inset:0;z-index:60;background:#0D0F12;color:#F2F3F4;font:400 14px/1.5 Geist,sans-serif;display:flex;flex-direction:column;padding:max(16px,env(safe-area-inset-top)) 18px 24px;box-sizing:border-box;overflow:auto}#ml-ex .ex-top{display:flex;justify-content:space-between;align-items:center;font:500 10px "Geist Mono",monospace;letter-spacing:.12em;text-transform:uppercase;color:#8A9097}#ml-ex .ex-top button{width:40px;height:40px;border:0;background:transparent;color:#8A9097;font:400 22px/1 Geist,sans-serif;cursor:pointer}#ml-ex h2{font:500 22px/1.25 Geist,sans-serif;margin:18px 0 8px}#ml-ex p{color:#C9CDD2;margin:6px 0}#ml-ex .ex-steps{margin:14px 0;padding:0;list-style:none}#ml-ex .ex-steps li{padding:10px 0;border-top:1px dashed rgba(255,255,255,.14);color:#C9CDD2}#ml-ex .ex-steps b{color:#00D1E6;font:500 11px "Geist Mono",monospace;margin-right:10px}#ml-ex .ex-go{margin-top:auto;min-height:52px;border:0;border-radius:999px;background:#F2F3F4;color:#0D0F12;font:500 12px "Geist Mono",monospace;letter-spacing:.1em;text-transform:uppercase;cursor:pointer}#ml-ex .ex-ghost{margin-top:10px;min-height:44px;border:1.5px solid rgba(242,243,244,.3);border-radius:999px;background:transparent;color:#F2F3F4;font:500 11px "Geist Mono",monospace;letter-spacing:.1em;text-transform:uppercase;cursor:pointer}#ml-ex .ex-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin:18px 0 10px}#ml-ex .ex-grid button{aspect-ratio:1;border:1.5px solid rgba(242,243,244,.18);border-radius:14px;background:#14171B;color:#F2F3F4;font:500 22px Geist,sans-serif;cursor:pointer;touch-action:manipulation}#ml-ex .ex-grid button.ok{background:rgba(0,209,230,.16);border-color:#00D1E6;color:#5FF0FC}#ml-ex .ex-grid button.bad{border-color:#E5484D}#ml-ex .ex-big{font:500 44px/1 "Geist Mono",monospace;color:#00D1E6;margin:10px 0}#ml-ex .ex-ring{width:200px;height:200px;margin:26px auto 14px;border-radius:50%;border:2px solid rgba(0,209,230,.5);box-shadow:0 0 30px rgba(0,209,230,.25);transition:transform 1.3s ease-in-out}#ml-ex .ex-ph{text-align:center;font:500 18px Geist,sans-serif}#ml-ex .ex-t{text-align:center;font:500 13px "Geist Mono",monospace;color:#8A9097;margin-top:6px}#ml-ex .ex-res{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin:18px 0}#ml-ex .ex-res div{background:#14171B;border-radius:14px;padding:14px}#ml-ex .ex-res span{display:block;font:500 10px "Geist Mono",monospace;letter-spacing:.12em;text-transform:uppercase;color:#8A9097}#ml-ex .ex-res strong{font:500 26px "Geist Mono",monospace}';
    document.head.appendChild(css);
  }

  // ——— эксперимент
  var root = null, iv = null;
  function stop() { clearInterval(iv); iv = null; }
  function close() { stop(); if (root) { root.remove(); root = null; } }
  function frame(kick) {
    style(); stop();
    if (!root) { root = el('div'); root.id = 'ml-ex'; root.setAttribute('role', 'dialog'); root.setAttribute('aria-label', 'Эксперимент'); document.body.appendChild(root); }
    root.innerHTML = '';
    var top = el('div', 'ex-top'); top.appendChild(el('span', '', kick));
    var x = el('button', '', '×'); x.type = 'button'; x.setAttribute('aria-label', 'Закрыть'); x.onclick = function () { ev('Эксперимент', 'close'); close(); }; top.appendChild(x);
    root.appendChild(top); return root;
  }
  function intro() {
    var r = frame('Эксперимент · около 3 минут');
    r.appendChild(el('h2', '', 'Проверь на себе'));
    r.appendChild(el('p', '', 'Посмотрим, как 2 минуты дыхания влияют на твоё внимание прямо сейчас.'));
    var ul = el('ul', 'ex-steps');
    [['01', 'Разминка: нажми числа от 1 до 16 по порядку'], ['02', '2 минуты дыхания: два вдоха носом, медленный выдох'], ['03', 'Та же разминка ещё раз']].forEach(function (s) { var li = el('li'); li.appendChild(el('b', '', s[0])); li.appendChild(document.createTextNode(s[1])); ul.appendChild(li); });
    r.appendChild(ul);
    var go = el('button', 'ex-go', 'Начать разминку'); go.type = 'button'; go.onclick = function () { ev('Эксперимент', 'start'); grid(1, function (t1) { breathe(function () { grid(2, function (t2) { result(t1, t2); }); }); }); };
    r.appendChild(go);
  }
  function grid(n, done) {
    var r = frame(n === 1 ? 'Шаг 1 из 3 · разминка' : 'Шаг 3 из 3 · снова разминка');
    r.appendChild(el('h2', '', n === 1 ? 'Нажимай от 1 до 16' : 'Ещё раз, от 1 до 16'));
    var info = el('p', '', 'Таймер пойдёт с первого нажатия.'); r.appendChild(info);
    var nums = []; for (var i = 1; i <= 16; i++) nums.push(i);
    for (var j = nums.length - 1; j > 0; j--) { var k = Math.floor(Math.random() * (j + 1)), t = nums[j]; nums[j] = nums[k]; nums[k] = t; }
    var g = el('div', 'ex-grid'), next = 1, t0 = 0;
    nums.forEach(function (v) {
      var b = el('button', '', String(v)); b.type = 'button';
      b.onclick = function () {
        if (!t0) t0 = performance.now();
        if (v === next) {
          b.classList.add('ok'); next++;
          info.textContent = next <= 16 ? 'Ищи ' + next : '';
          if (next > 16) { var ms = performance.now() - t0; setTimeout(function () { done(ms); }, 250); }
        } else { b.classList.add('bad'); setTimeout(function () { b.classList.remove('bad'); }, 300); }
      };
      g.appendChild(b);
    });
    r.appendChild(g);
  }
  function breathe(done) {
    var r = frame('Шаг 2 из 3 · дыхание');
    r.appendChild(el('h2', '', '2 минуты дыхания'));
    var ring = el('div', 'ex-ring'), ph = el('div', 'ex-ph', 'Вдох носом'), tt = el('div', 'ex-t', '2:00');
    r.appendChild(ring); r.appendChild(ph); r.appendChild(tt);
    var skip = el('button', 'ex-ghost', 'Хватит, дальше'); skip.type = 'button'; skip.style.display = 'none'; skip.onclick = function () { stop(); done(); }; r.appendChild(skip);
    var T = 120000, s = Date.now();
    iv = setInterval(function () {
      var e = Date.now() - s, c = e % 6000, left = Math.max(0, Math.ceil((T - e) / 1000));
      var p = c < 1320 ? 0 : c < 2040 ? 1 : 2;
      ph.textContent = ['Вдох носом', 'Ещё короткий вдох', 'Медленный выдох ртом'][p];
      ring.style.transform = 'scale(' + (p === 0 ? 1.12 : p === 1 ? 1.22 : 0.86) + ')';
      tt.textContent = Math.floor(left / 60) + ':' + pad(left % 60);
      if (e > 60000) skip.style.display = '';
      if (e >= T) { stop(); done(); }
    }, 200);
  }
  function result(t1, t2) {
    var h = get(EXP) || []; h.push({ d: dp(new Date()), a: Math.round(t1), b: Math.round(t2) }); set(EXP, h.slice(-20));
    var r = frame('Результат');
    var diff = t1 - t2, pct = Math.round(Math.abs(diff) / t1 * 100);
    r.appendChild(el('h2', '', diff > 300 ? 'После дыхания быстрее на ' + pct + '%' : diff < -300 ? 'Сегодня после дыхания чуть медленнее' : 'Почти одинаково'));
    var res = el('div', 'ex-res');
    [['До', t1], ['После', t2]].forEach(function (x) { var d = el('div'); d.appendChild(el('span', '', x[0])); d.appendChild(el('strong', '', fmt(x[1]))); res.appendChild(d); });
    r.appendChild(res);
    r.appendChild(el('p', '', diff > 300 ? 'Когда внимание собрано, глаза быстрее находят нужное число.' : diff < -300 ? 'Так бывает: после спокойного дыхания часть людей сначала двигается медленнее. Интереснее сравнить несколько раз.' : 'Внимание и так было в хорошей форме.'));
    r.appendChild(el('p', '', 'Часть разницы даёт привычка к таблице, поэтому интереснее повторить в другой день.' + (h.length > 1 ? ' Попыток сохранено: ' + h.length + '.' : '')));
    var go = el('button', 'ex-go', 'Готово'); go.type = 'button'; go.onclick = close; r.appendChild(go);
    ev('Эксперимент', 'done');
  }

  // ——— постик
  var box = null;
  function hidePost() { if (box) box.classList.remove('on'); }
  function showPost(P) {
    style();
    if (!box) { box = el('div'); box.id = 'ml-mp'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', 'Факт дня'); document.body.appendChild(box); }
    box.innerHTML = '';
    box.appendChild(el('div', 'mp-k', P.k));
    box.appendChild(el('h3', '', P.t));
    P.p.forEach(function (t) { box.appendChild(el('p', '', t)); });
    var row = el('div', 'mp-row');
    var a = el('button', 'mp-p', 'Проверить на себе · 3 мин'); a.type = 'button'; a.onclick = function () { hidePost(); ev('Постик', 'exp'); intro(); }; row.appendChild(a);
    var l = el('button', 'mp-s', 'Позже'); l.type = 'button'; l.onclick = function () { hidePost(); ev('Постик', 'later'); }; row.appendChild(l);
    box.appendChild(row);
    var x = el('button', 'mp-x', '×'); x.type = 'button'; x.setAttribute('aria-label', 'Закрыть'); x.onclick = function () { hidePost(); ev('Постик', 'close'); }; box.appendChild(x);
    var s = get(KEY) || {}; s.seen = (s.seen || []).concat(P.id); s.last = Date.now(); s.day = dp(new Date()); set(KEY, s);
    requestAnimationFrame(function () { box.classList.add('on'); });
    ev('Постик', 'show:' + P.id);
  }
  function pick() {
    var s = get(KEY) || {}, seen = s.seen || [], di = get('ml-diary') || {}, v = di[dp(ago(1))] || di[dp(new Date())];
    var left = POSTS.filter(function (p) { return seen.indexOf(p.id) < 0; });
    if (!left.length) return null;
    if (Array.isArray(v) && v[4] != null && v[4] <= 5) { var a = left.filter(function (p) { return p.id === 'sigh' || p.id === 'meta'; })[0]; if (a) return a; }
    return left[0];
  }
  function eligible() {
    if (get('ml-mode') !== 'help' || screen() !== 'ch-matrix-sub' || root) return false;
    var s = get(KEY) || {};
    if (s.off) return false;
    if (s.last && Date.now() - s.last < 6 * 864e5) return false;
    var so = get('ml-stoffer'); if (so && so.last && dp(new Date(so.last)) === dp(new Date())) return false;   // в день карточки стека не показываем
    if (document.getElementById('ml-so') && document.getElementById('ml-so').classList.contains('on')) return false;
    var di = get('ml-diary') || {};
    for (var j = 0; j <= 3; j++) { var v = di[dp(ago(j))]; if (Array.isArray(v) && ((v[3] != null && v[3] <= 3) || (v[4] != null && v[4] <= 3))) return false; }
    var td = get('ml-today'); if (!td || !td.total || td.doneN < td.total || (td.day || 0) < 3) return false;
    return !!pick();
  }
  var t0 = 0;
  setInterval(function () {
    if (box && box.classList.contains('on') && screen() !== 'ch-matrix-sub') hidePost();
    if (box && box.classList.contains('on')) return;
    if (!eligible()) { t0 = 0; return; }
    if (!t0) { t0 = Date.now(); return; }
    if (Date.now() - t0 >= 4000) { t0 = 0; var P = pick(); if (P) showPost(P); }
  }, 1000);
  window.MLExp = { open: intro, post: function (id) { var P = POSTS.filter(function (p) { return p.id === id; })[0] || POSTS[0]; showPost(P); } };
})();
