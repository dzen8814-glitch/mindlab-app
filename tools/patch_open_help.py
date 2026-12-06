"""Открыть режим «Помощник» (снять заглушку «скоро откроется»).
Запуск из корня репозитория: python3 tools/patch_open_help.py. Повторный запуск ничего не меняет.
Что снимает: 1) сброс ml-mode=help на bio при запуске; 2) на колесе выбора режима «Помощник»
вместо всплывашки «скоро откроется» сохраняет режим, как «Биохакер». 3) метки «скоро» на колесе, кнопка выбора как у «Биохакера», ведёт на help-intro. Функция MLSoon остаётся (не вызывается)."""
import pathlib
P = pathlib.Path(__file__).parent.parent / 'app.js'
s = P.read_text(encoding='utf-8')
a = 'try{ge("ml-mode")==="help"&&ve("ml-mode","bio")}catch{}'
b = 'if(v.key==="help"){try{e&&e.preventDefault&&e.preventDefault()}catch{}window.MLSoon&&window.MLSoon();return}'
R = [
    (a, ''),
    (b, ''),
    ('tag:"СКОРО \\xB7 ПОЛНЫЙ РЕЖИМ', 'tag:"ПОЛНЫЙ РЕЖИМ'),
    ('ctaT:v.key==="help"?"СКОРО \\xB7 ЧЕРЕЗ НЕСКОЛЬКО ДНЕЙ":', 'ctaT:'),
    ('+(v.key==="help"?"background:rgba(13,15,18,.55);color:#00D1E6;border:1px solid rgba(0,209,230,.55);cursor:default":"background:#F2F3F4;color:#0D0F12")', '+"background:#F2F3F4;color:#0D0F12"'),
    ('ctaHref:v.key==="help"?"menu-setup.dc.html":"sg-home.dc.html"', 'ctaHref:v.key==="help"?"help-intro.dc.html":"sg-home.dc.html"'),
]
n = 0
for x, y in R:
    c = s.count(x)
    assert c in (0, 1), (x[:40], c)
    if c:
        s = s.replace(x, y); n += 1
P.write_text(s, encoding='utf-8')
print('снято заглушек:', n)
