;(function () {
  // Знакомство с Главной: при первом входе на Главную (любой режим) Платон по шагам
  // подсвечивает блоки экрана и коротко объясняет, что где. Один раз, ключ ml-tour-home.
  // Заменяет первое приветствие Платона на Главной (ml-lab-hello ставится в конце).
  if (window.MLHomeTour) return;
  var KEY = 'ml-tour-home';
  function get(k) { try { return window.localStorage.getItem(k); } catch (e) { return null; } }
  function set(k, v) { try { window.localStorage.setItem(k, v); } catch (e) {} }
  function scr() { return String(location.hash || '').replace(/^#/, '').split(/[/?]/)[0]; }
  function ev(a, n) { try { window.MLStats && window.MLStats.event('Знакомство с Главной', { a: a, step: n }); } catch (e) {} }
  function seen(e) { if (!e) return null; var r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 ? e : null; }
  function $(s) {
    // «селектор^» — подсветить родителя найденного элемента (список шагов карточки «Старт»)
    var up = s.charAt(s.length - 1) === '^'; if (up) s = s.slice(0, -1);
    var a = document.querySelectorAll(s);
    for (var i = 0; i < a.length; i++) if (seen(a[i])) return up ? a[i].parentElement : a[i];
    return null;
  }

  function build() {
    var bio = get('ml-mode') === 'bio', S = [];
    function add(sel, t, d) { if ($(sel)) S.push({ sel: sel, t: t, d: d }); }
    S.push({ sel: null, t: 'Привет! Я <b>Платон</b>', d: 'Покажу за полминуты, что где на Главной. Дальше спрашивай меня о чём угодно.' });
    if (bio) {
      add('#app .ml-start a[href="stack-builder.dc.html"]^', 'Начни отсюда', 'Три шага на первый день: отметь стек, самочувствие и пройди тест реакции. Это твоя точка «до», с ней потом сравним курс.');
      if (!$('#app .ml-start')) add('#app .ml-hero', 'Как ты сегодня', 'Вечером передвинь три шкалы: фокус, энергия, сон. Так видно, что меняется на курсе.');
    } else {
      add('#app .ml-hero', 'Главное на сегодня', 'Здесь твой день: один шаг к цели минут на пять. Нажми, и откроется «Мой день».');
      add('#app a[href="anx-flow.dc.html"]', 'Если накрыло', 'Дыхание на 5 минут, когда тревожно или всё раздражает.');
    }
    add('#app a[href="menu-setup.dc.html"]', 'Режим', bio
      ? 'Здесь меняется режим приложения. «Помощник» добавляет план на день, практики и поддержку.'
      : 'Здесь можно переключиться на «Биохакер»: лёгкий режим со стеками и замерами.');
    add('#app .ml-prof', 'Профиль', 'Анкета, напоминания и настройки.');
    add('#app nav', 'Разделы внизу', bio
      ? '«Мой стек»: схема приёма. «Дневник»: самочувствие по дням. «Каталог»: стеки и цены. «Знания»: статьи простым языком.'
      : '«Мой день»: шаги курса. «Дневник»: самочувствие по дням. «Каталог»: стеки и цены. «Знания»: статьи простым языком.');
    add('#ml-lab-fab', 'А это я', 'Я есть на каждой странице. Спрашивай про схемы приёма, капсулы, непонятные слова или где что лежит.');
    return S;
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

  var root = null, spot = null, box = null, S = [], cur = 0, busy = false;

  function avatar() {
    var src = document.querySelector('#ml-lab-fab .lf-ring svg');
    var w = document.createElement('span'); w.className = 'tav'; w.setAttribute('aria-hidden', 'true');
    if (src) { var c = src.cloneNode(true); c.removeAttribute('class'); w.appendChild(c); }
    return w;
  }

  function place() {
    if (!root) return;
    var s = S[cur], el = s.sel ? $(s.sel) : null, vh = window.innerHeight, vw = window.innerWidth;
    root.classList.toggle('solo', !el);
    var bh = box.offsetHeight || 200, top;
    if (el) {
      var r = el.getBoundingClientRect(), pad = 6;
      var isFab = s.sel === '#ml-lab-fab';
      var L = Math.max(4, r.left - pad), T = Math.max(4, r.top - pad), W = Math.min(vw - 8, r.width + pad * 2), H = Math.min(vh - 8, r.height + pad * 2);
      spot.style.left = L + 'px'; spot.style.top = T + 'px'; spot.style.width = W + 'px'; spot.style.height = H + 'px';
      spot.style.borderRadius = isFab ? '50%' : (s.sel.indexOf('menu-setup') > -1 || s.sel.indexOf('ml-prof') > -1 ? '999px' : '22px');
      var below = vh - (T + H) - 16, above = T - 16;
      top = below >= bh + 8 ? T + H + 14 : above >= bh ? T - bh - 10 : Math.max(16, (vh - bh) / 2);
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
    ht.innerHTML = '<div class="tt">' + s.t + '</div><span class="tn">Платон · ' + (cur + 1) + ' из ' + S.length + '</span>';
    h.appendChild(ht); w.appendChild(h);
    var d = document.createElement('div'); d.className = 'td'; d.textContent = s.d; w.appendChild(d);
    box.appendChild(w);
    var r = document.createElement('div'); r.className = 'tr';
    var dots = document.createElement('span'); dots.className = 'tdots'; dots.setAttribute('aria-hidden', 'true');
    dots.innerHTML = S.map(function (x, j) { return '<i class="' + (j === cur ? 'on' : '') + '"></i>'; }).join('');
    r.appendChild(dots);
    if (!last) { var k = document.createElement('button'); k.type = 'button'; k.className = 'tk'; k.textContent = 'Пропустить'; k.onclick = function () { close('skip'); }; r.appendChild(k); }
    var g = document.createElement('button'); g.type = 'button'; g.className = 'tg'; g.textContent = last ? 'Понятно' : 'Дальше →';
    g.onclick = function () { if (busy) return; if (last) close('done'); else go(cur + 1); };
    r.appendChild(g); box.appendChild(r);
    place();
    requestAnimationFrame(function () { requestAnimationFrame(function () { if (box) { box.classList.add('on'); try { g.focus({ preventScroll: true }); } catch (e) {} } }); });
  }

  function go(n) {
    cur = n; var s = S[cur], el = s.sel ? $(s.sel) : null;
    if (el && s.sel !== '#app nav' && s.sel !== '#ml-lab-fab') {
      var r = el.getBoundingClientRect();
      if (r.top < 90 || r.bottom > window.innerHeight - 120) {
        busy = true; box.classList.remove('on');
        // верх блока ставим под шапку, чтобы облачко поместилось под ним
        // высокий блок (карточка «Старт») ставим ниже, облачко поместится над ним
        var bh = (box && box.offsetHeight) || 210, tall = r.height > window.innerHeight - bh - 150;
        var sc = el.closest('.ml-scroll'), dy = r.top - (tall ? bh + 34 : 96);
        try { if (sc) sc.scrollBy({ top: dy, behavior: 'smooth' }); else el.scrollIntoView({ block: 'start', behavior: 'smooth' }); } catch (e) { el.scrollIntoView(); }
        setTimeout(function () { busy = false; if (root) render(); }, 450);
        return;
      }
    }
    render();
  }

  function close(how) {
    if (!root) return;
    set(KEY, '1');
    var d = new Date(), dk = d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate();
    if (!get('ml-lab-hello')) set('ml-lab-hello', dk);
    if (!get('ml-lab-tip')) set('ml-lab-tip', dk);
    ev(how, cur + 1);
    var r = root; root = null; spot = null; box = null;
    r.style.transition = 'opacity .35s'; r.style.opacity = '0';
    setTimeout(function () { if (r.parentNode) r.parentNode.removeChild(r); }, 380);
    try { var sc = document.querySelector('#app .ml-scroll'); if (sc) sc.scrollTo({ top: 0, behavior: 'smooth' }); } catch (e) {}
  }

  function open(src) {
    if (root) return;
    S = build(); if (S.length < 2) return;
    cur = 0;
    if (!document.getElementById('ml-tour-css')) { var st = document.createElement('style'); st.id = 'ml-tour-css'; st.textContent = CSS; document.head.appendChild(st); }
    root = document.createElement('div'); root.id = 'ml-tour'; root.className = 'solo';
    root.setAttribute('role', 'dialog'); root.setAttribute('aria-modal', 'true'); root.setAttribute('aria-label', 'Знакомство с Главной');
    var c = document.createElement('div'); c.className = 'tc';
    ['click', 'pointerdown', 'touchmove', 'wheel'].forEach(function (t) { c.addEventListener(t, function (e) { e.preventDefault(); e.stopPropagation(); }, { passive: false }); });
    spot = document.createElement('div'); spot.className = 'ts';
    box = document.createElement('div'); box.className = 'tb';
    root.appendChild(c); root.appendChild(spot); root.appendChild(box);
    document.body.appendChild(root);
    ev(src === 'manual' ? 'replay' : 'start', 0);
    render();
  }

  function pending() { return !get(KEY) && !!get('ml-mode') && scr() === 'sg-home'; }
  function check() {
    if (root || !pending() || window.__mlSplash) return;
    if (window.MLBioIntroPending && window.MLBioIntroPending()) return;
    if (document.getElementById('ml-bi')) return;
    open('auto');
  }
  var t0 = 0;
  function later(ms) { clearTimeout(t0); t0 = setTimeout(check, ms); }

  window.MLTourPending = function () { return !!root || pending(); };
  window.MLHomeTour = function () { set(KEY, ''); try { window.localStorage.removeItem(KEY); } catch (e) {} if (scr() === 'sg-home') open('manual'); };
  window.addEventListener('hashchange', function () { if (root && scr() !== 'sg-home') close('left'); later(1100); });
  window.addEventListener('ml-splash-done', function () { later(1300); });
  window.addEventListener('ml-bi-done', function () { later(1100); });
  window.addEventListener('resize', function () { if (root) place(); });
  later(1800);
})();
