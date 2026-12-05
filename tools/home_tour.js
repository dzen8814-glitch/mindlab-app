;(function () {
  // Знакомство с Главной и экранами: при первом заходе на экран Платон по шагам
  // подсвечивает то, что там может быть непонятно. Каждый экран один раз,
  // ключ ml-tour-<id> (у Главной ml-tour-home). Приветствие Платона на Главной
  // заменяется знакомством (ml-lab-hello ставится в конце).
  // С tg-0.17.4: сами открываются только Главная и «Мой стек» (auto). На остальных
  // экранах Платон один раз мягко предлагает «Подсказать, что здесь?» у своей кнопки.
  // Два «Пропустить»/«×» подряд → ml-tour-quiet: больше ничего сам не предлагает.
  if (window.MLHomeTour) return;
  function get(k) { try { return window.localStorage.getItem(k); } catch (e) { return null; } }
  function set(k, v) { try { window.localStorage.setItem(k, v); } catch (e) {} }
  function scr() { return String(location.hash || '').replace(/^#/, '').split(/[/?]/)[0]; }
  function isBio() { return get('ml-mode') === 'bio'; }
  function ev(id, a, n) { try { window.MLStats && window.MLStats.event('Подсказки Платона', { screen: id, a: a, step: n }); } catch (e) {} }
  function seen(e) { if (!e) return null; var r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 ? e : null; }
  function low(t) { return String(t || '').toLowerCase().replace(/\s+/g, ' '); }

  // Поиск блока: css-селектор; «txt» — элемент должен содержать текст;
  // «up» — подняться к родителю на столько уровней; «next» — взять следующий блок.
  function $(q) {
    if (typeof q === 'string') q = { q: q };
    var up = 0, s = q.q;
    if (s.charAt(s.length - 1) === '^') { up = 1; s = s.slice(0, -1); }
    up += q.up || 0;
    var a = document.querySelectorAll(s);
    for (var i = 0; i < a.length; i++) {
      var e = a[i];
      if (!seen(e)) continue;
      if (q.txt && low(e.innerText || e.getAttribute('aria-label')).indexOf(low(q.txt)) < 0) continue;
      for (var j = 0; j < up && e.parentElement; j++) e = e.parentElement;
      if (q.next && e.nextElementSibling) e = e.nextElementSibling;
      return e;
    }
    return null;
  }

  // Подсказки по экранам. Шаг: [что подсветить, заголовок, текст]. Если блока нет, шаг пропускается.
  var NAV = '#app nav';
  var TOURS = [
    { id: 'home', key: 'ml-tour-home', auto: 1, on: ['sg-home'], steps: function (bio) {
      var S = [[null, 'Привет! Я <b>Платон</b>', 'Покажу за полминуты, что где на Главной. Дальше спрашивай меня о чём угодно.']];
      if (bio) {
        if ($('#app .ml-start')) S.push(['#app .ml-start a[href="stack-builder.dc.html"]^', 'Начни отсюда', 'Три шага на первый день: отметь стек, самочувствие и пройди тест реакции. Это твоя точка «до», с ней потом сравним курс.']);
        else S.push(['#app .ml-hero', 'Как ты сегодня', 'Вечером передвинь три шкалы: фокус, энергия, сон. Так видно, что меняется на курсе.']);
      } else {
        S.push(['#app .ml-hero', 'Главное на сегодня', 'Здесь твой день: один шаг к цели минут на пять. Нажми, и откроется «Мой день».']);
        S.push(['#app a[href="anx-flow.dc.html"]', 'Если накрыло', 'Дыхание на 5 минут, когда тревожно или всё раздражает.']);
      }
      S.push(['#app a[href="menu-setup.dc.html"]', 'Режим', bio
        ? 'Здесь меняется режим приложения. «Помощник» добавляет план на день, практики и поддержку.'
        : 'Здесь можно переключиться на «Биохакер»: лёгкий режим со стеками и замерами.']);
      S.push(['#app .ml-prof', 'Профиль', 'Анкета, напоминания и настройки.']);
      S.push([NAV, 'Разделы внизу', bio
        ? '«Мой стек»: схема приёма. «Дневник»: самочувствие по дням. «Каталог»: стеки и цены. «Знания»: статьи простым языком.'
        : '«Мой день»: шаги курса. «Дневник»: самочувствие по дням. «Каталог»: стеки и цены. «Знания»: статьи простым языком.']);
      S.push(['#ml-lab-fab', 'А это я', 'Я есть на каждой странице. Если на каком-то экране непонятно, жми на меня и спрашивай.']);
      return S;
    } },

    { id: 'stack-pick', auto: 1, on: ['stack-builder'], when: function () { return !!$({ q: '#app button', txt: 'Собрать схему' }); }, steps: function () { return [
      [{ q: '#app button', txt: 'Готовый стек', up: 1 }, 'Готовый или свой', 'Купил готовый стек MindLab, выбери его в списке. Брал баночки по отдельности или набор собирали лично под тебя, открой «Свой набор» и отметь каждую.'],
      [{ q: '#app button', txt: 'антидепрессанты' }, 'Если пьёшь лекарства', 'Поставь галочку. Тогда схема проверит опасные сочетания и подскажет, что обсудить с консультантом.'],
      [{ q: '#app button', txt: 'Собрать схему' }, 'Схема по времени', 'Приложение разложит капсулы по времени от твоего подъёма. Время подъёма потом можно поменять.']
    ]; } },

    { id: 'stack-scheme', auto: 1, on: ['stack-builder'], when: function () { return !!$('#app .fin button[aria-label^="Отметить приём"]') || !!$({ q: '#app button', txt: 'Поменять стек' }); }, steps: function () { return [
      [{ q: '#app .ml-sv .fin' }, 'Строка приёма', 'Время, что принять и сколько капсул. Нажми на название вещества, и откроется статья о нём. Выпил капсулы, нажми кружок справа.'],
      [{ q: '#app button', txt: 'Указать своё' }, 'Твоё время', 'Встаёшь не в 8 утра? Укажи время подъёма и отбоя, и вся схема сдвинется под тебя.'],
      [{ q: '#app button', txt: 'Изменить' }, 'Твоё время', 'Здесь меняется время подъёма и отбоя. Схема сдвинется под него.'],
      [{ q: '#app a[href="reminders.dc.html"]' }, 'Напоминания', 'Бот MindLab напишет в Telegram, когда пора принять капсулы. Включается здесь.']
    ]; } },

    { id: 'diary', on: ['sg-diary'], steps: function () { return [
      [{ q: '#app .cap', up: 1 }, 'Три шкалы', 'Передвинь каждую от 0 до 10 про сегодняшний день. Сохраняется само.'],
      [{ q: '#app button', txt: 'Ещё 3 шкалы' }, 'По желанию', 'Мотивация, настроение и спокойствие. Можно не трогать, основные три важнее.'],
      [{ q: '#app button', txt: 'Мой курс' }, 'Мой курс', 'Итог по неделям: как менялись шкалы, приёмы и тесты с начала курса.']
    ]; } },

    { id: 'catalog', on: ['sg-catalog'], steps: function () { return [
      [{ q: '#app button.fx', txt: 'Ноотропы', up: 1 }, 'Три полки', '«Ноотропы»: отдельные вещества. «Стеки»: готовые наборы из нескольких баночек. «Добавки»: основа и восстановление.'],
      [{ q: '#app a.fx-row[href="sg-product.dc.html"]' }, 'Карточка', 'Нажми на строку. Внутри: кому подойдёт, как принимать, когда нельзя, насколько изучено и отзывы.'],
      [{ q: '#app a[href="sg-order.dc.html"]' }, 'Твой заказ', 'Сюда попадает всё, что ты добавил кнопкой «В заказ». Оформление через админа MindLab в Telegram.']
    ]; } },

    { id: 'product', on: ['sg-product', /^p-/], steps: function () { return [
      [{ q: '#app span.h2', txt: 'Что внутри', up: 1 }, 'Что внутри', 'Нажми на баночку, откроется её карточка с подробностями.'],
      [{ q: '#app span.h2', txt: 'Насколько это проверено', next: 1 }, 'Насколько проверено', 'Тут сказано, на ком изучали вещество и насколько крупные были исследования.'],
      [{ q: '#app a[href="stack-builder.dc.html"]', txt: 'В мой стек' }, 'В мой стек', 'Добавит это в твою схему приёма, и приложение посчитает время.']
    ]; } },

    { id: 'know', on: ['sg-know'], steps: function () { return [
      [{ q: '#app .kn-tabs' }, 'Разделы', 'Листай вбок. Если не знаешь, с чего начать, открой «База»: там статьи для новичков по порядку.'],
      [{ q: '#app a.fx-row[href^="kn-"]' }, 'Статья', 'Справа время чтения. Статьи короткие, их можно читать по одной в день.']
    ]; } },

    { id: 'profile', on: ['sg-profile'], steps: function () { return [
      [{ q: '#app a[href="sg-diary.dc.html"]', up: 1 }, 'Мой прогресс', 'Сколько дней ты с MindLab, сколько приёмов отмечено и как идёт дневник.'],
      [{ q: '#app a[href="reminders.dc.html"]' }, 'Напоминания', 'Колокольчик: напоминания о капсулах и о дневнике. Их присылает бот MindLab в Telegram.']
    ]; } },

    { id: 'reminders', on: ['reminders'], steps: function () { return [
      [{ q: '#app button[aria-label*="напоминание в"]', up: 1 }, 'Включить', 'Нажми на строку, чтобы включить напоминание. Сообщение придёт от бота MindLab в Telegram.'],
      [{ q: '#app .rm-tw' }, 'Время', 'Нажми на время, чтобы поменять его.']
    ]; } },

    { id: 'stock', on: ['bio-stock'], when: function () { return !!$('#app .sk-tw'); }, steps: function () { return [
      [{ q: '#app .sk-tw' }, 'Когда открыл', 'Укажи дату, когда начал баночку. По схеме приложение посчитает, на сколько дней хватит.'],
      [{ q: '#app .sk-b', up: 1 }, 'Несколько баночек', 'Если купил две или больше, добавь их плюсом.'],
      [{ q: '#app button[aria-label^="Напомнить о заказе"]' }, 'Вовремя заказать', 'Включи, и за 5 дней до конца баночки придёт напоминание.']
    ]; } },

    { id: 'games', on: ['games-hub'], steps: function () { return [
      [{ q: '#app .gm-btn' }, 'Разминка', 'Каждая игра на 30–60 секунд и показывает, как ты сегодня. Первые три раза игра настраивается под тебя, потом сравнивает с твоим средним.'],
      [null, 'Где результаты', 'Всё сохраняется в Дневник. Там видно, как меняются реакция и внимание по дням.']
    ]; } },

    { id: 'laborant', on: ['laborant'], steps: function () { return [
      [{ q: '#app .lb-chips' }, 'Готовые вопросы', 'Нажми любой, если не знаешь, с чего начать. «Все вопросы» откроет полный список по темам.'],
      [{ q: '#app .lb-in', up: 1 }, 'Свой вопрос', 'Пиши как другу, своими словами. Про самочувствие и сочетание с лекарствами лучше спросить админа MindLab, я дам ссылку.']
    ]; } },

    { id: 'adhd', on: ['adhd-hub'], steps: function () { return [
      [{ q: '#app a[href="focus-day0.dc.html"]' }, 'Самопроверка', 'Три минуты вопросов покажут, какие трудности у тебя сильнее. Диагноз ставит только врач.'],
      [{ q: '#app a[href="day1.dc.html"]' }, 'Трек «Фокус»', 'Четыре недели, по одной небольшой практике в день.'],
      [{ q: '#app .ml-sv6 button' }, 'Карточки', 'Как проявляются трудности с вниманием. Начни с «Прочитай сначала».']
    ]; } }
  ];

  function keyOf(T) { return T.key || 'ml-tour-' + T.id; }
  function matches(T, s) { return T.on.some(function (x) { return typeof x === 'string' ? x === s : x.test(s); }); }
  function pick() {
    var s = scr(); if (!s || !get('ml-mode')) return null;
    for (var i = 0; i < TOURS.length; i++) {
      var T = TOURS[i];
      if (!matches(T, s) || get(keyOf(T))) continue;
      if (!T.auto && get('ml-tour-quiet') && !window.__mlTourForce) continue;
      if (T.when && !T.when()) continue;
      return T;
    }
    return null;
  }

  var CSS = '#ml-tour{position:fixed;inset:0;z-index:2147481000;font-family:Geist,system-ui,sans-serif;-webkit-tap-highlight-color:transparent}' +
    '#ml-tour .tc{position:absolute;inset:0;background:rgba(4,6,8,0);transition:background .45s}' +
    '#ml-tour.solo .tc{background:rgba(4,6,8,.8)}' +
    '#ml-tour .ts{position:absolute;border-radius:22px;box-shadow:0 0 0 200vmax rgba(4,6,8,.8),0 0 0 1.5px #00D1E6,0 0 22px rgba(0,209,230,.55);transition:left .55s cubic-bezier(.16,1,.3,1),top .55s cubic-bezier(.16,1,.3,1),width .55s cubic-bezier(.16,1,.3,1),height .55s cubic-bezier(.16,1,.3,1),border-radius .55s,opacity .35s;pointer-events:none}' +
    '#ml-tour.solo .ts{opacity:0}' +
    '#ml-tour .ts:after{content:"";position:absolute;inset:-6px;border-radius:inherit;border:1.5px solid rgba(0,209,230,.55);animation:tpPulse 1.8s ease-out infinite}' +
    '@keyframes tpPulse{0%{opacity:.9;transform:scale(1)}100%{opacity:0;transform:scale(1.06)}}' +
    '#ml-tour .tb{position:absolute;left:16px;right:16px;max-width:380px;margin:0 auto;box-sizing:border-box;padding:16px 16px 14px;border-radius:22px;background:#F2F3F4;color:#0D0F12;box-shadow:0 18px 44px rgba(0,0,0,.6),0 0 0 1px rgba(0,209,230,.4);opacity:0;transform:translateY(10px) scale(.97);transition:opacity .4s,transform .5s cubic-bezier(.16,1,.3,1),top .55s cubic-bezier(.16,1,.3,1)}' +
    '#ml-tour .tb.on{opacity:1;transform:none}' +
    '#ml-tour .th{display:flex;align-items:center;gap:12px}' +
    '#ml-tour .tav{width:46px;height:46px;flex:none;border-radius:50%;background:#12181e;border:2px solid #00D1E6;overflow:hidden;display:flex}#ml-tour .tav svg{width:100%;height:100%}' +
    '#ml-tour .tt{font-size:18px;font-weight:500;letter-spacing:-.01em;line-height:1.2}#ml-tour .tt b{font-weight:600;color:#008796}' +
    '#ml-tour .tn{display:block;margin-top:3px;font:500 10px "Geist Mono",monospace;letter-spacing:.12em;text-transform:uppercase;color:#6B7079}' +
    '#ml-tour .td{margin-top:10px;font-size:14.5px;line-height:1.5;color:#22262B}' +
    '#ml-tour .tw>*{animation:tpIn .5s cubic-bezier(.16,1,.3,1) both}#ml-tour .tw>*:nth-child(2){animation-delay:.08s}' +
    '@keyframes tpIn{0%{opacity:0;transform:translateY(6px);filter:blur(3px)}100%{opacity:1;transform:none;filter:none}}' +
    '#ml-tour .tr{display:flex;align-items:center;gap:10px;margin-top:14px}' +
    '#ml-tour .tdots{flex:1;display:flex;gap:5px}#ml-tour .tdots i{width:6px;height:6px;border-radius:50%;background:rgba(13,15,18,.18);transition:background .3s,width .3s}#ml-tour .tdots i.on{width:16px;border-radius:3px;background:#00A9BA}' +
    '#ml-tour button{font:inherit;cursor:pointer}' +
    '#ml-tour .tk{border:0;background:none;min-height:44px;padding:0 6px;font:500 10.5px "Geist Mono",monospace;letter-spacing:.1em;text-transform:uppercase;color:#6B7079}' +
    '#ml-tour .tg{border:0;min-height:44px;padding:0 20px;border-radius:999px;background:#0D0F12;color:#F2F3F4;font:500 11px "Geist Mono",monospace;letter-spacing:.1em;text-transform:uppercase}' +
    '@media (prefers-reduced-motion:reduce){#ml-tour *{animation:none!important;transition:none!important}}';

  var root = null, spot = null, box = null, S = [], cur = 0, busy = false, T = null, at = '';

  function avatar() {
    var src = document.querySelector('#ml-lab-fab .lf-ring svg');
    var w = document.createElement('span'); w.className = 'tav'; w.setAttribute('aria-hidden', 'true');
    if (src) { var c = src.cloneNode(true); c.removeAttribute('class'); w.appendChild(c); }
    return w;
  }
  function fixed(el) { for (var e = el; e && e !== document.body; e = e.parentElement) { var p = getComputedStyle(e).position; if (p === 'fixed' || p === 'sticky') return true; } return false; }
  function scroller(el) { for (var e = el.parentElement; e && e !== document.body; e = e.parentElement) { var o = getComputedStyle(e).overflowY; if ((o === 'auto' || o === 'scroll') && e.scrollHeight > e.clientHeight + 4) return e; } return null; }
  function round(el) { var r = el.getBoundingClientRect(), br = parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0; return br >= Math.min(r.width, r.height) / 2 - 1 ? (r.width - r.height < 4 && r.height - r.width < 4 ? '50%' : '999px') : Math.max(14, br + 6) + 'px'; }

  function place() {
    if (!root) return;
    var s = S[cur], el = s[0] ? $(s[0]) : null, vh = window.innerHeight, vw = window.innerWidth;
    root.classList.toggle('solo', !el);
    var bh = box.offsetHeight || 200, top;
    if (el) {
      var r = el.getBoundingClientRect(), pad = 6;
      var L = Math.max(4, r.left - pad), Tp = Math.max(4, r.top - pad), W = Math.min(vw - 8, r.width + pad * 2), H = Math.min(vh - 8 - Tp, r.height + pad * 2);
      spot.style.left = L + 'px'; spot.style.top = Tp + 'px'; spot.style.width = W + 'px'; spot.style.height = H + 'px';
      spot.style.borderRadius = round(el);
      var below = vh - (Tp + H) - 16, above = Tp - 16;
      top = below >= bh + 8 ? Tp + H + 14 : above >= bh ? Tp - bh - 10 : Math.max(16, (vh - bh) / 2);
    } else {
      spot.style.left = vw / 2 + 'px'; spot.style.top = vh / 2 + 'px'; spot.style.width = '0px'; spot.style.height = '0px';
      top = Math.max(16, (vh - bh) / 2);
    }
    box.style.top = Math.round(top) + 'px';
  }

  function render() {
    var s = S[cur], last = cur === S.length - 1;
    box.classList.remove('on');
    box.innerHTML = '';
    var w = document.createElement('div'); w.className = 'tw';
    var h = document.createElement('div'); h.className = 'th';
    h.appendChild(avatar());
    var ht = document.createElement('div');
    ht.innerHTML = '<div class="tt">' + s[1] + '</div><span class="tn">Платон' + (S.length > 1 ? ' · ' + (cur + 1) + ' из ' + S.length : '') + '</span>';
    h.appendChild(ht); w.appendChild(h);
    var d = document.createElement('div'); d.className = 'td'; d.textContent = s[2]; w.appendChild(d);
    box.appendChild(w);
    var r = document.createElement('div'); r.className = 'tr';
    var dots = document.createElement('span'); dots.className = 'tdots'; dots.setAttribute('aria-hidden', 'true');
    if (S.length > 1) dots.innerHTML = S.map(function (x, j) { return '<i class="' + (j === cur ? 'on' : '') + '"></i>'; }).join('');
    r.appendChild(dots);
    if (!last) { var k = document.createElement('button'); k.type = 'button'; k.className = 'tk'; k.textContent = 'Пропустить'; k.onclick = function () { close('skip'); }; r.appendChild(k); }
    var g = document.createElement('button'); g.type = 'button'; g.className = 'tg'; g.textContent = last ? 'Понятно' : 'Дальше →';
    g.onclick = function () { if (busy) return; if (last) close('done'); else go(cur + 1); };
    r.appendChild(g); box.appendChild(r);
    place();
    requestAnimationFrame(function () { requestAnimationFrame(function () { if (box) { box.classList.add('on'); try { g.focus({ preventScroll: true }); } catch (e) {} } }); });
  }

  function go(n) {
    cur = n; var s = S[cur], el = s[0] ? $(s[0]) : null;
    if (el && !fixed(el)) {
      var r = el.getBoundingClientRect(), vh = window.innerHeight, bh = (box && box.offsetHeight) || 210;
      var fits = r.top >= 80 && r.bottom <= vh - 90 && (vh - r.bottom - 106 >= bh || r.top - 22 >= bh);
      var sc = scroller(el);
      if (!fits && sc) {
        busy = true; box.classList.remove('on');
        // высокий блок ставим ниже, чтобы облачко поместилось над ним; обычный под шапку
        var tall = r.height > vh - bh - 150, want = Math.max(tall ? bh + 34 : 96, sc.getBoundingClientRect().top + 34), dy = r.top - want;
        sc.scrollTop += dy;
        setTimeout(function () { busy = false; if (root) render(); }, 260);
        return;
      }
    }
    render();
  }

  function close(how) {
    if (!root) return;
    set(keyOf(T), '1');
    skips(how === 'skip');
    if (T.id === 'home') {
      var d = new Date(), dk = d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate();
      if (!get('ml-lab-hello')) set('ml-lab-hello', dk);
      if (!get('ml-lab-tip')) set('ml-lab-tip', dk);
    }
    ev(T.id, how, cur + 1);
    var r = root, home = T.id === 'home'; root = null; spot = null; box = null; T = null;
    r.style.transition = 'opacity .35s'; r.style.opacity = '0';
    setTimeout(function () { if (r.parentNode) r.parentNode.removeChild(r); }, 380);
    if (home) { try { var sc = document.querySelector('#app .ml-scroll'); if (sc) sc.scrollTo({ top: 0, behavior: 'smooth' }); } catch (e) {} }
  }

  function open(t) {
    if (root) return;
    var bio = isBio();
    S = t.steps(bio).filter(function (s) { return !s[0] || $(s[0]); });
    // одинаковые заголовки подряд (например, два варианта «Твоё время») оставляем первым
    S = S.filter(function (s, i) { return !S.slice(0, i).some(function (p) { return p[1] === s[1]; }); });
    if (!S.length || (t.id === 'home' && S.length < 2)) return;
    T = t; cur = 0; at = scr();
    if (!document.getElementById('ml-tour-css')) { var st = document.createElement('style'); st.id = 'ml-tour-css'; st.textContent = CSS; document.head.appendChild(st); }
    root = document.createElement('div'); root.id = 'ml-tour'; root.className = 'solo';
    root.setAttribute('role', 'dialog'); root.setAttribute('aria-modal', 'true'); root.setAttribute('aria-label', 'Подсказки Платона');
    var c = document.createElement('div'); c.className = 'tc';
    ['click', 'pointerdown', 'touchmove', 'wheel'].forEach(function (x) { c.addEventListener(x, function (e) { e.preventDefault(); e.stopPropagation(); }, { passive: false }); });
    spot = document.createElement('div'); spot.className = 'ts';
    box = document.createElement('div'); box.className = 'tb';
    root.appendChild(c); root.appendChild(spot); root.appendChild(box);
    document.body.appendChild(root);
    ev(t.id, 'start', 0);
    go(0);
  }

  // Два отказа подряд (Пропустить или ×) — больше не предлагаем подсказки сами
  function skips(no) {
    if (!no) { set('ml-tour-no', '0'); return; }
    var n = (+get('ml-tour-no') || 0) + 1; set('ml-tour-no', String(n));
    if (n >= 2) { set('ml-tour-quiet', '1'); ev('all', 'quiet', 0); }
  }

  // Мягкое предложение у кнопки Платона: «Подсказать, что здесь?»
  var offer = null, offT = 0;
  var OCSS = '#ml-tof{position:fixed;z-index:2147480900;max-width:250px;box-sizing:border-box;padding:12px 12px 10px 14px;border-radius:18px;background:rgba(18,24,30,.94);-webkit-backdrop-filter:blur(14px);backdrop-filter:blur(14px);color:#E6E8EA;font-family:Geist,system-ui,sans-serif;box-shadow:0 14px 34px rgba(0,0,0,.55),0 0 0 1px rgba(0,209,230,.45);opacity:0;transform:translateY(8px) scale(.96);transform-origin:100% 100%;transition:opacity .4s,transform .5s cubic-bezier(.16,1,.3,1)}' +
    '#ml-tof.on{opacity:1;transform:none}' +
    '#ml-tof .ot{font-size:14.5px;line-height:1.35;font-weight:500}#ml-tof .ot b{color:#00D1E6;font-weight:600}' +
    '#ml-tof .on2{display:block;margin-top:2px;font:500 10px "Geist Mono",monospace;letter-spacing:.12em;text-transform:uppercase;color:#7C838C}' +
    '#ml-tof .or{display:flex;gap:6px;margin-top:8px;align-items:center}' +
    '#ml-tof button{font:inherit;cursor:pointer;border:0;min-height:40px;border-radius:999px}' +
    '#ml-tof .oy{padding:0 16px;background:#00D1E6;color:#0D0F12;font:600 11px "Geist Mono",monospace;letter-spacing:.1em;text-transform:uppercase}' +
    '#ml-tof .ox{padding:0 10px;background:none;color:#7C838C;font:500 10.5px "Geist Mono",monospace;letter-spacing:.1em;text-transform:uppercase}' +
    '#ml-tof:after{content:"";position:absolute;right:22px;bottom:-6px;width:12px;height:12px;background:rgba(18,24,30,.94);transform:rotate(45deg);box-shadow:1px 1px 0 rgba(0,209,230,.45)}' +
    '@media (prefers-reduced-motion:reduce){#ml-tof{transition:none}}';
  function hideOffer(how) {
    clearTimeout(offT);
    if (!offer) return;
    var o = offer; offer = null;
    o.classList.remove('on');
    setTimeout(function () { if (o.parentNode) o.parentNode.removeChild(o); }, 420);
    if (how) ev(o.dataset.id, how, 0);
  }
  function showOffer(t) {
    var fab = document.getElementById('ml-lab-fab');
    if (!seen(fab)) return;
    var S0 = t.steps(isBio()).filter(function (s) { return !s[0] || $(s[0]); });
    if (!S0.length) return;
    set(keyOf(t), '1'); // предлагаем на экране один раз; можно открыть снова через MLHomeTour()
    if (!document.getElementById('ml-tof-css')) { var st = document.createElement('style'); st.id = 'ml-tof-css'; st.textContent = OCSS; document.head.appendChild(st); }
    var o = document.createElement('div'); o.id = 'ml-tof'; o.dataset.id = t.id; o.setAttribute('role', 'status');
    o.innerHTML = '<div class="ot">Подсказать, <b>что здесь</b>?</div><span class="on2">Платон · ' + (S0.length > 1 ? S0.length + ' коротких шага' : 'одна подсказка') + '</span>';
    var r = document.createElement('div'); r.className = 'or';
    var y = document.createElement('button'); y.type = 'button'; y.className = 'oy'; y.textContent = 'Покажи';
    var x = document.createElement('button'); x.type = 'button'; x.className = 'ox'; x.textContent = 'Не надо'; x.setAttribute('aria-label', 'Не надо подсказок');
    y.onclick = function () { hideOffer('offer_yes'); skips(false); open(t); };
    x.onclick = function () { hideOffer('offer_no'); skips(true); };
    r.appendChild(y); r.appendChild(x); o.appendChild(r);
    document.body.appendChild(o);
    var fr = fab.getBoundingClientRect(), vw = window.innerWidth;
    o.style.right = Math.max(10, vw - fr.right) + 'px';
    o.style.bottom = Math.max(10, window.innerHeight - fr.top + 12) + 'px';
    offer = o; at = scr(); ev(t.id, 'offer', 0);
    requestAnimationFrame(function () { requestAnimationFrame(function () { o.classList.add('on'); }); });
    offT = setTimeout(function () { hideOffer('offer_timeout'); }, 9000);
  }

  function check() {
    if (root || offer || window.__mlSplash) return;
    if (window.MLBioIntroPending && window.MLBioIntroPending()) return;
    if (document.getElementById('ml-bi')) return;
    if (document.querySelector('#ml-pl-day.on')) return;
    var t = pick(); if (!t) return;
    if (t.auto || window.__mlTourForce) { window.__mlTourForce = 0; open(t); } else showOffer(t);
  }
  var t0 = 0;
  function later(ms) { clearTimeout(t0); t0 = setTimeout(check, ms); }

  // Главная: приветствие Платона ждёт, пока не пройдено знакомство с ней
  // и на экранах первого входа «Помощника» (концепция, анкета, День 0), чтобы облачко не закрывало текст:
  // там Платон уже виден кнопкой «Спросить», а знакомится он на Главной.
  var FIRST = { 'help-intro': 1, 'onboarding': 1, 'intro-day0': 1 };
  window.MLTourPending = function () { return (!!root && T && T.id === 'home') || (!get('ml-tour-home') && !!get('ml-mode') && (scr() === 'sg-home' || !!FIRST[scr()])); };
  // Повтор подсказок текущего экрана (например, из Платона): MLHomeTour()
  window.MLHomeTour = function () {
    var s = scr();
    TOURS.forEach(function (x) { if (matches(x, s)) { try { window.localStorage.removeItem(keyOf(x)); } catch (e) {} } });
    window.__mlTourForce = 1; hideOffer();
    later(50);
  };
  window.addEventListener('hashchange', function () { if (root && scr() !== at) close('left'); if (offer && scr() !== at) hideOffer('offer_left'); later(1300); });
  // экран «Мой стек» меняет вид без смены адреса (выбор → схема)
  document.addEventListener('click', function (e) { if (!root && e.target && e.target.closest && e.target.closest('#app button')) later(1300); }, true);
  window.addEventListener('ml-splash-done', function () { later(1300); });
  window.addEventListener('ml-bi-done', function () { later(1100); });
  window.addEventListener('resize', function () { if (root) place(); });
  later(1800);
})();
