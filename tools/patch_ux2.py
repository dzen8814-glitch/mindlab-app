"""UX-правки 2 (6.12.2026): нижнее меню на «Мой стек», кнопка Платона в анкете у шапки.
Запуск из корня репозитория: python3 tools/patch_ux2.py. Повторный запуск обновляет модуль.
Шаблон меню: tools/nav_stack.html (снят с экрана Дневника, активна вкладка «Мой стек»)."""
import json, pathlib
HERE = pathlib.Path(__file__).parent
P = HERE.parent / 'app.js'
s = P.read_text(encoding='utf-8')

# 1. позиция боковой кнопки Платона: в анкете (onboarding) она у шапки справа
old = 'D?(e=i*.78,o=t.right-30*i,r=t.top+t.height*.6-30*e)'
new = 'D?(e=i*.78,o=t.right-30*i,r=ae==="onboarding"?t.top+44*i:t.top+t.height*.6-30*e)'
if new in s:
    print('1. уже есть')
else:
    assert s.count(old) == 1, s.count(old)
    s = s.replace(old, new)
    print('1. кнопка Платона: ок')

# 2. модуль ux_fixes2.js с шаблоном меню
nav = (HERE / 'nav_stack.html').read_text(encoding='utf-8').strip()
fx = (HERE / 'ux_fixes2.js').read_text(encoding='utf-8').replace("'__NAV__'", json.dumps(nav, ensure_ascii=False))
mark = ';(function () {\n  // MindLab UX-правки 2'
if mark in s:
    a = s.index(mark)
    b = s.index('})();\n', a) + len('})();\n')
    s = s[:a] + fx.rstrip('\n') + '\n' + s[b:]
    print('2. модуль обновлён')
else:
    s = s.rstrip('\n') + '\n' + fx.rstrip('\n') + '\n'
    print('2. модуль добавлен')
P.write_text(s, encoding='utf-8')
