;(function () {
  // Помощник без стека: редкая карточка «если захочешь поддержку для фокуса».
  // Показ только в момент успеха (главное на день сделано), после первой недели,
  // не чаще раза в 14 дней, максимум 3 раза. Никогда: при лекарствах, высокой тревоге,
  // низком настроении или спокойствии в дневнике, после «Больше не предлагать».
  if (window.MLStackOffer) return;
  var LS = window.localStorage, KEY = 'ml-stoffer', REV = 'https://t.me/+D-g_WI_vL6U1MDYy';
  function get(k) { try { var v = LS.getItem(k); return v ? JSON.parse(v) : null; } catch (e) { try { return LS.getItem(k); } catch (e2) { return null; } } }
  function set(k, v) { try { LS.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function pad(n) { return String(n).padStart(2, '0'); }
  function dp(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function ago(n) { var d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - n); return d; }
  function screen() { return String(location.hash || '').replace(/^#/, '').split(/[/?]/)[0]; }
  function ev(a) { try { window.MLStats && window.MLStats.event('Помощник · карточка стека', { a: a }); } catch (e) {} }
  function hasStack() {
    var st = get('ml-stack');
    if (st && typeof st === 'object' && (st.mode === 'ready' || (st.own && Object.keys(st.own).some(function (k) { return st.own[k]; })))) return true;
    var o = get('ml-onb') || {}; return o.stack === 'y';
  }
  function coreDays() {
    var d = get('ml-done-general') || {}, n = 0;
    Object.keys(d).forEach(function (k) { var x = d[k] || {}; if (x.step && x.start) n++; });
    return n;
  }
  function eligible() {
    if (get('ml-mode') !== 'help' || screen() !== 'ch-matrix-sub') return false;
    var s = get(KEY) || {};
    if (s.off || (s.n || 0) >= 3) return false;
    if (s.last && (Date.now() - s.last) < 14 * 864e5) return false;
    if (hasStack()) return false;
    var o = get('ml-onb') || {};
    if (o.meds !== 'n') return false;                        // лекарства или «не знаю»
    try { if (LS.getItem('ml-meds') === '1') return false; } catch (e) {}
    var sc = o.sc || {};
    if ((sc.anx || 0) >= 7) return false;                    // высокая тревога: не предлагаем
    var di = get('ml-diary') || {};
    for (var j = 0; j <= 3; j++) { var v = di[dp(ago(j))]; if (Array.isArray(v) && ((v[3] != null && v[3] <= 3) || (v[4] != null && v[4] <= 3))) return false; }
    var td = get('ml-today'); if (!td || !td.total || td.doneN < td.total || (td.day || 0) < 8) return false;
    if (coreDays() < 5) return false;
    return true;
  }
  var box = null;
  function ui() {
    if (box) return box;
    var css = document.createElement('style');
    css.textContent = '#ml-so{position:fixed;left:12px;right:12px;bottom:92px;z-index:31;max-width:420px;margin:0 auto;box-sizing:border-box;padding:16px 16px 12px;background:#14171B;color:#E6E8EA;border-radius:18px;box-shadow:0 18px 40px rgba(0,0,0,.6),0 0 0 1px rgba(242,243,244,.14);font:400 13.5px/1.5 Geist,sans-serif;opacity:0;translate:0 14px;transition:opacity .45s,translate .5s cubic-bezier(.16,1,.3,1);pointer-events:none;max-height:calc(100vh - 140px);overflow:auto}#ml-so.on{opacity:1;translate:0 0;pointer-events:auto}#ml-so .so-k{font:500 10px "Geist Mono",monospace;letter-spacing:.12em;text-transform:uppercase;color:#8A9097;margin-bottom:6px;padding-right:34px}#ml-so h3{margin:0 0 8px;font:500 16px/1.3 Geist,sans-serif;color:#F2F3F4}#ml-so p{margin:6px 0}#ml-so ul{margin:6px 0;padding-left:18px}#ml-so li{margin:4px 0;color:#C9CDD2}#ml-so .so-row{display:flex;gap:8px;margin-top:12px;flex-wrap:wrap}#ml-so button,#ml-so a.so-b{min-height:40px;padding:0 14px;border-radius:999px;font:500 11px "Geist Mono",monospace;letter-spacing:.08em;text-transform:uppercase;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;text-decoration:none;box-sizing:border-box}#ml-so .so-p{flex:1 1 100%;border:0;background:#F2F3F4;color:#0D0F12}#ml-so .so-s{flex:1;border:1.5px solid rgba(242,243,244,.3);background:transparent;color:#F2F3F4}#ml-so .so-x{position:absolute;top:10px;right:10px;width:34px;height:34px;min-height:0;padding:0;border:0;background:transparent;color:#8A9097;font:400 20px/1 Geist,sans-serif}#ml-so .so-off{display:block;margin:10px auto 0;min-height:32px;border:0;background:transparent;color:#8A9097;text-transform:none;letter-spacing:0;font:400 12px Geist,sans-serif;text-decoration:underline}@media (prefers-reduced-motion:reduce){#ml-so{transition:none}}';
    document.head.appendChild(css);
    box = document.createElement('div'); box.id = 'ml-so'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', 'Поддержка для фокуса, по желанию');
    document.body.appendChild(box); return box;
  }
  function el(tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }
  function hide() { if (box) box.classList.remove('on'); }
  function later() { var s = get(KEY) || {}; s.last = Date.now(); set(KEY, s); hide(); }
  function note(t) { var N = get('ml-lab-notes') || []; if (!N.some(function (x) { return x && x.t === t; })) { N.push({ t: t, d: Date.now() }); set('ml-lab-notes', N.slice(-10)); } }
  function toPlaton() {
    try {
      var log = get('ml-lab-log') || { msgs: [] }, msgs = Array.isArray(log.msgs) ? log.msgs : [];
      msgs.push({ who: 'lab', ps: [
        { t: 'Давай сначала поймём, нужно ли тебе это вообще.', c: '' },
        { t: 'Что сейчас мешает больше всего: взяться за дело, удержать внимание или к вечеру просто нет сил? Расскажи своими словами. Я объясню, что тут обычно помогает: привычки, практики и, если захочешь, добавки.', c: '' }
      ], links: [], acts: [] });
      set('ml-lab-log', { at: Date.now(), msgs: msgs.slice(-40) });
    } catch (e) {}
    note('интересовался добавками для фокуса (карточка в Помощнике)');
    try { if (window.__ml && window.__ml.go) { window.__ml.go('laborant'); return; } } catch (e) {}
    location.hash = '#laborant';
  }
  function show() {
    var b = ui(), o = get('ml-onb') || {}, sc = o.sc || {}, n = coreDays();
    b.innerHTML = '';
    b.appendChild(el('div', 'so-k', 'По желанию · можно пропустить'));
    b.appendChild(el('h3', '', 'Если захочешь поддержку для фокуса'));
    b.appendChild(el('p', '', 'Дней с главным шагом в курсе: ' + n + '. Это результат твоих привычек, и для них добавки не нужны.'));
    b.appendChild(el('p', '', 'Некоторые добавляют к привычкам ноотропы. Исследований пока мало, и они небольшие:'));
    var ul = el('ul');
    ul.appendChild(el('li', '', 'CDP-холин: 75 подростков, 28 дней. Внимание по тестам стало лучше, чем на плацебо. Работу оплатил производитель.'));
    ul.appendChild(el('li', '', 'Ежовик: пилот на 41 взрослом. Через час после приёма тест на внимание проходили быстрее, по остальным тестам за 4 недели разница почти не видна.'));
    b.appendChild(ul);
    b.appendChild(el('p', '', 'В отзывах люди часто пишут, что с капсулами им проще браться за дела. Это личный опыт, у всех по-разному.'));
    if ((sc.attn || 0) >= 8 && ((sc.imp || 0) >= 7 || (sc.start || 0) >= 8)) b.appendChild(el('p', '', 'Если подозреваешь у себя СДВГ, начни с врача: добавки его не лечат.'));
    var row = el('div', 'so-row');
    var p = el('button', 'so-p', 'Спросить Платона, нужно ли мне'); p.type = 'button'; p.onclick = function () { later(); ev('platon'); toPlaton(); }; row.appendChild(p);
    var r = el('a', 'so-b so-s', 'Отзывы'); r.href = REV; r.target = '_blank'; r.rel = 'noopener'; r.onclick = function () { ev('reviews'); }; row.appendChild(r);
    var l = el('button', 'so-s', 'Не сейчас'); l.type = 'button'; l.onclick = function () { later(); ev('later'); }; row.appendChild(l);
    b.appendChild(row);
    var off = el('button', 'so-off', 'Больше не предлагать'); off.type = 'button';
    off.onclick = function () { var s = get(KEY) || {}; s.off = 1; s.last = Date.now(); set(KEY, s); note('просил не предлагать ему добавки и стеки, пока сам не спросит'); hide(); ev('off'); };
    b.appendChild(off);
    var x = el('button', 'so-x', '×'); x.type = 'button'; x.setAttribute('aria-label', 'Закрыть'); x.onclick = function () { later(); ev('close'); }; b.appendChild(x);
    var s = get(KEY) || {}; s.n = (s.n || 0) + 1; s.last = Date.now(); set(KEY, s);
    requestAnimationFrame(function () { b.classList.add('on'); });
    ev('show');
  }
  var t0 = 0;
  function tick() {
    if (box && box.classList.contains('on') && screen() !== 'ch-matrix-sub') hide();
    if (box && box.classList.contains('on')) return;
    if (!eligible()) { t0 = 0; return; }
    if (!t0) { t0 = Date.now(); return; }
    if (Date.now() - t0 >= 2500) { t0 = 0; show(); }       // даём сначала увидеть «День засчитан»
  }
  setInterval(tick, 1000);
  window.MLStackOffer = { eligible: eligible, show: show };
})();
