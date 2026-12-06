"""Платон: дата в «сейчас» и новые кнопки из ответа ИИ (6.12.2026).
- ctx.now в чате и в заметке дня теперь с датой («вс 6.12 21:00»): ИИ считает дни до событий из памяти
  («экзамен 20.12») и вспоминает их в заметке дня.
- [GO:stack] «Мой стек →», [GO:mode] «Сменить режим →», [GO:practice] «Дыхание →» (только в «Помощнике»).
Запуск из корня репозитория: python3 tools/patch_platon_coach.py. Повторный запуск ничего не меняет.
Тот же код даты внесён в server-ai/platon_daily.src.js."""
import pathlib
ROOT = pathlib.Path(__file__).parent.parent
P = ROOT / 'app.js'
s = P.read_text(encoding='utf-8')
R = [
    ('lbAINow(){const d=new Date;return["вс","пн","вт","ср","чт","пт","сб"][d.getDay()]+" "+this.lbHm(',
     'lbAINow(){const d=new Date;return["вс","пн","вт","ср","чт","пт","сб"][d.getDay()]+" "+d.getDate()+"."+(d.getMonth()+1)+" "+this.lbHm('),
    ("now = ['вс', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб'][new Date().getDay()] + ' ' + pad(hh)",
     "now = ['вс', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб'][new Date().getDay()] + ' ' + new Date().getDate() + '.' + (new Date().getMonth() + 1) + ' ' + pad(hh)"),
    ('shop:["Каталог →","sg-catalog.dc.html"]};return!g||!M[g]||g==="day"&&c.bio?[]',
     'shop:["Каталог →","sg-catalog.dc.html"],stack:["Мой стек →","stack-builder.dc.html"],mode:["Сменить режим →","menu-setup.dc.html"],practice:["Дыхание →","anx-flow.dc.html"]};return!g||!M[g]||(g==="day"||g==="practice")&&c.bio?[]'),
]
for old, new in R:
    if new in s:
        print('уже есть:', new[:50]); continue
    assert s.count(old) == 1, (old[:50], s.count(old))
    s = s.replace(old, new); print('ок:', new[:50])
P.write_text(s, encoding='utf-8')
D = ROOT / 'server-ai' / 'platon_daily.src.js'
d = D.read_text(encoding='utf-8')
if R[1][0] in d:
    D.write_text(d.replace(R[1][0], R[1][1]), encoding='utf-8'); print('ок: platon_daily.src.js')
