;(function () {
  // MindLab UX-правки 3 (7.12.2026): время «Моего дня» по анкете и плану Дня 0
  function rd(k) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : null } catch (e) { return null } }
  function wr(k, v) { try { localStorage.setItem(k, JSON.stringify(v)) } catch (e) {} }
  function hm(m) { m = Math.round(m); m = ((m % 1440) + 1440) % 1440; return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0') }
  function mn(t) { var p = String(t || '').split(':'); return p.length === 2 ? (+p[0]) * 60 + (+p[1]) : null }
  function dk() { var d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0') }

  // Слоты дня, как в анкете («Твой первый день»)
  function slots() {
    var t = rd('ml-onb'); if (!t || typeof t !== 'object') return null
    var v = t.wake != null ? t.wake : 480, C = t.sleep != null ? t.sleep : 1380
    var a = t.workS != null ? t.workS : 540, s = t.workE != null ? t.workE : 1080, d = t.focus != null ? t.focus : 600
    if (C <= v) C += 1440
    var job = t.job === 'y', wd = new Date().getDay(), P = (t.wk !== false) && job && (wd === 0 || wd === 6)
    var Y = job && !P, Q = t.goal === 'work' || t.goal === 'study', S = { v: v, C: C, a: a, s: s, job: Y, atWork: t.atWork === 'y' }
    if (Y) {
      if (Q) { S.step = a; S.start = a + 15 } else { S.step = v + 15; S.start = Math.min(s + 60, C - 120) }
      if (S.atWork) S.prac = a + Math.round((s - a) / 60) * 30
      else if (C - s >= 180) S.prac = s + 30
    } else {
      var oe = P ? v + 120 : d; S.step = oe; S.start = oe + 15; S.prac = Math.min(oe + 360, C - 240)
    }
    S.stack = v + 30; S.med = C - 90; S.eve = C - 60
    var pl = rd('ml-d0plan')
    if (pl && pl.when) {
      var w = pl.when
      S.plan = w === 'm' ? v + 60 : w === 'l' ? (Y ? a + Math.round((s - a) / 60) * 30 : 780) : w === 'h' ? (Y ? s + 60 : 1110) : C - 300
    }
    return S
  }
  window.MLSlots = slots

  window.MLSlotFix = function (tasks) {
    try {
      var S = slots(); if (!S || !Array.isArray(tasks)) return tasks
      var lin = function (m) { return S.v + (m - 480) * (S.C - S.v) / 900 }
      var out = tasks.map(function (x, i) {
        var m = mn(x.time); if (m == null) return x
        var n
        if (x.id === 'step') n = S.step
        else if (x.id === 'start') n = S.plan != null ? S.plan : S.start
        else if (x.id === 'stack') n = S.stack
        else if (x.id === 'med' || x.id === 'body') n = S.med
        else if (x.id === 'eve') n = S.eve
        else if (x.id === 'breathe' && S.prac != null) n = S.prac
        else {
          n = Math.round(lin(m) / 30) * 30
          if (S.job && !S.atWork && n >= S.a && n < S.s) n = S.s + 30
        }
        n = Math.max(S.v, Math.min(S.C - 30, n))
        return Object.assign({}, x, { time: hm(n), _o: i, _m: n })
      })
      out.sort(function (p, q) { return (p._m - q._m) || (p._o - q._o) })
      for (var k = 1; k < out.length; k++) if (out[k]._m != null && out[k]._m <= out[k - 1]._m) { out[k] = Object.assign({}, out[k], { _m: out[k - 1]._m + 30, time: hm(out[k - 1]._m + 30) }) }
      return out
    } catch (e) { return tasks }
  }

  // План Дня 0: сохранить и поставить в «Мой день»
  window.MLD0Save = function (when, step, obs, text) {
    try {
      wr('ml-d0plan', { when: when, step: step || '', obs: obs || '', text: text || '', d: dk() })
      var n = rd('ml-dayn-general'); if (n && n > 1) return
      var st = rd('ml-step-general') || {}; if (!st[1]) { st[1] = step || text || ''; wr('ml-step-general', st) }
      var dn = rd('ml-done-general') || {}; dn[1] = Object.assign({}, dn[1] || {}, { step: true }); wr('ml-done-general', dn)
    } catch (e) {}
  }

  // Линия помощи по стране из анкеты (экран «Помощь рядом» в «Тревожно?»)
  window.MLHelpline = function () {
    var c = ''; try { c = (rd('ml-onb') || {}).country || '' } catch (e) {}
    var T = {
      de: ['tel:08001110111', '0800 111 0 111', 'Telefonseelsorge \u00B7 Германия \u00B7 бесплатно и круглосуточно'],
      ru: ['tel:88003334434', '8 800 333-44-34', 'Кризисная линия доверия \u00B7 Россия \u00B7 бесплатно'],
      by: ['tel:80173524444', '8 017 352 44 44', 'Телефон доверия для взрослых \u00B7 Минск \u00B7 круглосуточно'],
      kz: ['tel:150', '150', 'Линия доверия для детей и молодёжи \u00B7 Казахстан']
    }
    var r = T[c] || ['https://findahelpline.com/ru-RU', 'findahelpline.com', 'Линии помощи по странам \u00B7 выбери свою']
    return { tel: r[0], num: r[1], lab: r[2], note: T[c] ? 'Номер подобран по стране из анкеты' : 'Страну можно указать в анкете, тогда здесь будет местный номер' }
  }
  // Подсказку «Как устроен твой день» показываем один раз
  window.MLGuideSeen = function (k) {
    try { var key = 'ml-guide-' + k; if (localStorage.getItem(key)) return true; localStorage.setItem(key, '1'); return false } catch (e) { return false }
  }
})();
