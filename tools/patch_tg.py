#!/usr/bin/env python3
"""Доводка свежей сборки app.js (из app/www) под Telegram Mini App.
Запуск: python3 tools/patch_tg.py app.js   (повторный запуск ничего не ломает)
1) напоминания: без уведомлений телефона расписание уходит в window.MLTgRem (tg.js → сервер → бот);
2) экраны напоминаний считают Телеграм «приложением», тексты подсказок про бота вместо телефона.
"""
import re, sys
p = sys.argv[1] if len(sys.argv) > 1 else 'app.js'
a = open(p, encoding='utf-8').read()
esc = lambda s: ''.join(c if ord(c) < 128 else '\\u%04X' % ord(c) for c in s)
pat = re.compile(r'async function (\w+)\((\w+)\)\{if\(!X\)return\{ok:!1,reason:"web"\}')
ms = list(pat.finditer(a))
if ms:
    assert len(ms) == 2, 'ожидались 2 функции напоминаний'
    for m, kind in reversed(list(zip(ms, ['daily', 'stock']))):
        fn, arg = m.group(1), m.group(2)
        a = a[:m.start()] + f'async function {fn}({arg}){{if(!X)return window.MLTgRem?window.MLTgRem("{kind}",{arg}):{{ok:!1,reason:"web"}}' + a[m.end():]
a = a.replace('window.MLNative={native:ke,', 'window.MLNative={native:ke||!!(window.MLTg&&window.MLTg.inTg),')
for old, new in [
    ("Когда включишь первое напоминание, телефон спросит разрешение на уведомления.",
     "Напоминания пришлёт бот MindLab в Телеграме. Когда включишь первое, Телеграм спросит, можно ли боту тебе писать."),
    ("Когда включишь, телефон может спросить разрешение на уведомления.",
     "Напоминание пришлёт бот MindLab. Когда включишь, Телеграм может спросить, можно ли боту тебе писать."),
    ("Телефон не разрешил уведомления. Открой настройки телефона, найди MindLab и включи уведомления.",
     "Боту пока нельзя тебе писать. Включи напоминание ещё раз и нажми «Разрешить» в окне Телеграма."),
]:
    a = a.replace(esc(old), esc(new))
open(p, 'w', encoding='utf-8').write(a)
print('ok:', a.count('window.MLTgRem'), 'вызова MLTgRem')
