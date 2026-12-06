;(function () {
  // MindLab UX-правки 2 (6.12.2026), перед открытием «Помощника».
  // 1) На экране «Мой стек» (stack-builder) не было нижнего меню: дописываем его в конец экрана,
  //    вкладка «Мой стек» отмечена. Меню то же, что на остальных вкладках (ссылки ловит общий роутер).
  // 2) В анкете «Помощника» боковая кнопка Платона стоит у шапки справа и не закрывает цифры шкал
  //    и поле ввода (позиция считается в Ye(), правка в patch_ux2.py).
  if (window.MLUxFix2) return;
  window.MLUxFix2 = 1;
  var NAV = '__NAV__';
  function cur() { return decodeURIComponent(location.hash.replace(/^#\/?/, '')); }
  function fix() {
    if (cur() !== 'stack-builder') return;
    var root = document.querySelector('#app .ml-root');
    if (!root || root.querySelector(':scope > nav')) return;
    var box = document.createElement('div');
    box.innerHTML = NAV;
    var nav = box.firstChild;
    nav.setAttribute('data-ml-nav', '1');
    // контент экрана сжимается под меню, список прокручивается внутри
    var kids = root.children;
    for (var i = 0; i < kids.length; i++) {
      var c = kids[i];
      if (c.style && c.style.flex && c.style.flex.indexOf('1') === 0) { c.style.overflowY = 'auto'; c.style.paddingBottom = '16px'; }
    }
    var svg = root.querySelector(':scope > svg:last-child');
    if (svg) root.insertBefore(nav, svg); else root.appendChild(nav);
  }
  var t = 0;
  function soon() { clearTimeout(t); t = setTimeout(fix, 30); }
  window.addEventListener('hashchange', soon);
  function watch() {
    var app = document.getElementById('app');
    if (!app) return setTimeout(watch, 200);
    new MutationObserver(soon).observe(app, { childList: true, subtree: true });
    soon();
  }
  watch();
})();
