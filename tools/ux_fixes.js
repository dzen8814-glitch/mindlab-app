;(function () {
  // MindLab UX-правки (5.12.2026).
  // 1) Экран не уезжает вбок: у корня экрана (.ml-root) широкая фоновая картинка, и при фокусе
  //    на поле браузер прокручивал экран по горизонтали (анкета «Помощника» прилипала к левому краю).
  // 2) Кнопка Платона не закрывает ссылку «Ещё нет капсул? Каталог →» в карточке «Старт».
  if (window.MLUxFix) return;
  window.MLUxFix = 1;
  document.addEventListener('scroll', function (e) {
    var t = e.target;
    if (t && t.classList && t.classList.contains('ml-root') && t.scrollLeft) t.scrollLeft = 0;
  }, true);
  var st = document.createElement('style');
  st.textContent = '#app .ml-root{overflow-x:hidden}' +
    '#app .ml-start a[href="sg-catalog.dc.html"]{margin-right:64px}';
  (document.head || document.documentElement).appendChild(st);
})();
