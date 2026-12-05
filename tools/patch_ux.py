#!/usr/bin/env python3
"""UX-правки 5.12.2026 поверх собранного app.js. Повторный запуск ничего не меняет.

Запуск: python3 tools/patch_ux.py app.js
1. Цель одним тапом на первом экране вступления «Биохакера» (пишется в ml-onb.goal, как в анкете «Помощника»).
2. Платон знает цель: строка в контексте для ИИ (чат) и в заметке дня.
3. Ответы Платона про данные приведены к Mini App: облако Telegram, напоминания, отметки из бота.
4. Тексты «хранится только на телефоне» в анкете и самопроверке уточнены.
5. tools/ux_fixes.js: экран не уезжает вбок; кнопка Платона не закрывает ссылку в Каталог.
"""
import re, sys, pathlib

P = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else 'app.js')
s = P.read_text(encoding='utf-8')
HERE = pathlib.Path(__file__).parent


def rep(old, new, mark=None):
    global s
    if (mark and mark in s) or (not mark and new in s and old not in s):
        print('  уже есть:', (mark or new)[:60]); return
    n = s.count(old)
    if n != 1:
        raise SystemExit('найдено %d раз: %r' % (n, old[:90]))
    s = s.replace(old, new); print('  ok:', old[:60])


def set_ps(tid, texts, extra_note=None):
    """Заменить ps:[...] у темы Платона id:"tid" на новые абзацы."""
    global s
    i = s.find('id:"%s"' % tid)
    if i < 0:
        raise SystemExit('нет темы ' + tid)
    a = s.find('ps:[', i)
    j, depth = a + 3, 0
    while True:
        c = s[j]
        if c == '"':
            j += 1
            while s[j] != '"':
                j += 2 if s[j] == '\\' else 1
        elif c == '[':
            depth += 1
        elif c == ']':
            depth -= 1
            if depth == 0:
                break
        j += 1
    parts = ['t(%s)' % js(x) for x in texts]
    if extra_note:
        parts.append('t(%s,"lb-note")' % js(extra_note))
    new = 'ps:[' + ','.join(parts) + ']'
    if s[a:j + 1] == new:
        print('  уже есть: тема', tid); return
    s = s[:a] + new + s[j + 1:]
    print('  ok: тема', tid)


def js(t):
    return '"' + t.replace('\\', '\\\\').replace('"', '\\"') + '"'


print('1. Цель одним тапом во вступлении «Биохакера»')
rep("note: 'Напоминания о приёме пришлёт бот MindLab в Телеграме, если включишь их в схеме приёма.' },",
    "note: 'Напоминания о приёме пришлёт бот MindLab в Телеграме, если включишь их в схеме приёма.', goal: 1 },")
rep("    if (p.lead) h += '<div class=\"ld\">' + esc(p.lead) + '</div>';\n    (p.ps",
    "    if (p.lead) h += '<div class=\"ld\">' + esc(p.lead) + '</div>';\n"
    "    if (p.goal) { var gv = ''; try { gv = (JSON.parse(get('ml-onb') || '{}') || {}).goal || ''; } catch (e) {}\n"
    "      h += '<div class=\"gq\"><span>Для чего тебе курс?</span><i>Нажми один вариант, и Платон будет подсказывать под твою цель. Можно пропустить.</i><div class=\"gc\">' +\n"
    "        GOALS.map(function (g) { return '<button type=\"button\" data-g=\"' + g[0] + '\" class=\"' + (gv === g[0] ? 'on' : '') + '\" aria-pressed=\"' + (gv === g[0]) + '\">' + esc(g[1]) + '</button>'; }).join('') + '</div></div>'; }\n"
    "    (p.ps", mark='Для чего тебе курс?')
rep("  var ARR = '<svg width=\"16\" height=\"16\" viewBox=\"0 0 256 256\" fill=\"currentColor\" aria-hidden=\"true\"><path d=\"M224.49,136.49",
    "  var GOALS = [['work', 'Работа'], ['proj', 'Свой проект'], ['study', 'Учёба'], ['lang', 'Язык или навык'], ['focus', 'Просто энергия']];\n"
    "  CSS += \"#ml-bi .gq{margin-top:18px;border:1px solid rgba(0,209,230,.28);border-radius:18px;padding:14px 14px 12px;background:rgba(0,209,230,.05)}\" +\n"
    "    \"#ml-bi .gq span{display:block;font-size:16px;color:#F2F3F4}#ml-bi .gq i{display:block;margin-top:4px;font-style:normal;font-size:12.5px;line-height:1.4;color:#8A8F98}\" +\n"
    "    \"#ml-bi .gc{margin-top:12px;display:flex;flex-wrap:wrap;gap:8px}\" +\n"
    "    \"#ml-bi .gc button{all:unset;cursor:pointer;min-height:40px;padding:0 14px;border-radius:999px;border:1px solid rgba(242,243,244,.28);font-size:14px;color:#E6E8EA;display:inline-flex;align-items:center;transition:background .25s,color .25s,border-color .25s}\" +\n"
    "    \"#ml-bi .gc button.on{background:#00D1E6;border-color:#00D1E6;color:#03181B}\";\n"
    "  var ARR = '<svg width=\"16\" height=\"16\" viewBox=\"0 0 256 256\" fill=\"currentColor\" aria-hidden=\"true\"><path d=\"M224.49,136.49",
    mark='var GOALS = [')
rep("      else if (b.getAttribute('data-a') === 'more') render(true);",
    "      else if (b.getAttribute('data-a') === 'more') render(true);\n"
    "      else if (b.getAttribute('data-g')) {\n"
    "        var g = b.getAttribute('data-g'), o = {};\n"
    "        try { o = JSON.parse(get('ml-onb') || '{}') || {}; } catch (e2) {}\n"
    "        o.goal = o.goal === g ? null : g; if (!o.goal) delete o.goal;\n"
    "        set('ml-onb', JSON.stringify(o));\n"
    "        [].forEach.call(root.querySelectorAll('.gc button'), function (x) { var on = x.getAttribute('data-g') === o.goal; x.classList.toggle('on', on); x.setAttribute('aria-pressed', String(on)); });\n"
    "        try { if (window.MLStats && window.MLStats.event) window.MLStats.event('Цель в Биохакере', { goal: o.goal || 'нет' }); } catch (e3) {}\n"
    "      }",
    mark="getAttribute('data-g')")

print('2. Платон знает цель')
GL = 'const GL={proj:"свой проект",work:"работа и рост",study:"учёба или экзамен",lang:"язык или навык",focus:"больше фокуса и энергии"};b.goal&&GL[b.goal]&&o.push("цель человека: "+GL[b.goal]+(b.ft?" ("+String(b.ft).slice(0,80)+")":""))'
i = s.find('lbAIMe(){')
k = s.find('}catch{}return o.join("\\n").slice(0,1800)}lbAIArt', i)
if GL in s:
    print('  уже есть: цель в контексте ИИ')
elif k < 0 or k - i > 5000:
    raise SystemExit('не найден конец lbAIMe')
else:
    s = s[:k] + ';' + GL + s[k:]
    print('  ok: цель в контексте ИИ')
rep("    if (!get('ml-pl-first')) o.push('первая заметка: да');",
    "    try { var ob = get('ml-onb') || {}, GLD = { proj: 'свой проект', work: 'работа и рост', study: 'учёба или экзамен', lang: 'язык или навык', focus: 'больше фокуса и энергии' }; if (ob.goal && GLD[ob.goal]) o.push('цель человека: ' + GLD[ob.goal] + (ob.ft ? ' (' + String(ob.ft).slice(0, 80) + ')' : '')); } catch (e) {}\n"
    "    if (!get('ml-pl-first')) o.push('первая заметка: да');", mark="o.push('цель человека: ' + GLD")

print('3. Ответы Платона про данные (Mini App)')
set_ps('data', [
    'Твои записи (дневник, стек, отметки, игры) хранятся на телефоне и копируются в облачное хранилище Telegram, которое привязано к твоему аккаунту и боту MindLab. На другом устройстве с тем же Telegram они появятся сами. Аккаунта и регистрации у MindLab нет.',
    'Если включишь напоминания, сервер MindLab хранит их время и текст, чтобы бот написал вовремя. Отметки, сделанные кнопкой «Принял» в боте, хранятся там 40 дней.',
    'Если вопроса нет в моей базе, я отправляю его ИИ на сервер MindLab без имени: сам вопрос, последние сообщения нашего разговора и цифры из приложения (средние по дневнику, отметки, тесты, цель).'],
    'Если ты разрешил анонимную статистику, уходят факты действий и тексты вопросов мне, без имени. Вопросы хранятся 90 дней, по ним видно, где я отвечаю плохо.')
set_ps('app_phone', [
    'Открой MindLab в том же аккаунте Telegram на новом телефоне. Записи подтянутся из облака Telegram сами.'],
    'Если записи не появились, закрой приложение и открой его снова через минуту. Другой аккаунт Telegram начинает с чистого листа.')
set_ps('lost', [
    'Записи хранятся на телефоне и в облаке Telegram. Если приложение открыто из другого аккаунта Telegram, там будет чистый лист.',
    'Если аккаунт тот же, а записи пропали, напиши админу, что было и когда пропало.'])
set_ps('app_reset', [
    'Вернуться к любому дню курса можно без сброса: в «Моём дне» нажми на нужный день в полосе недели.'],
    'Кнопки полного сброса пока нет. Если нужно начать всё с нуля, напиши админу.')
set_ps('app_stats', [
    'Это необязательная анонимная статистика: какие экраны открывают и где бросают, чтобы делать приложение понятнее. Включается только с твоего согласия.',
    'Не уходят оценки дневника, ответы анкеты, имя и геолокация. Тексты вопросов мне уходят без имени: так видно, где я отвечаю плохо.'],
    'Выключить можно в Профиле, переключатель «Анонимная статистика».')
rep('Всё это остаётся в телефоне.")', 'Эти записи лежат в телефоне и в облаке Telegram.")')
rep('я прошу помощи у ИИ на сервере MindLab и даю ему только тексты из своей базы.',
    'я прошу помощи у ИИ на сервере MindLab и даю ему тексты из своей базы и цифры из приложения, без имени.')

print('4. «Только на телефоне» в анкете и самопроверке')
for old, new in [
    ('Ответы хранятся только на твоём телефоне.', 'Ответы хранятся у тебя: в телефоне и в облаке Telegram.'),
    ('Ответ хранится только на телефоне.', 'Ответ хранится у тебя: в телефоне и в облаке Telegram.'),
    ('диагноз по ним не ставят. Ответы хранятся только на телефоне.', 'диагноз по ним не ставят. Ответы хранятся у тебя: в телефоне и в облаке Telegram.'),
    ('Диагноз по нему не ставят, ответы хранятся только на телефоне.', 'Диагноз по нему не ставят, ответы хранятся у тебя в телефоне и в облаке Telegram.'),
]:
    if old in s:
        s = s.replace(old, new); print('  ok:', old[:50])
    else:
        print('  уже есть или нет:', old[:50])

print('5. ux_fixes.js')
fx = (HERE / 'ux_fixes.js').read_text(encoding='utf-8')
if 'if (window.MLUxFix) return;' in s:
    a = s.index(';(function () {\n  // MindLab UX-правки')
    b = s.index('})();\n', a) + len('})();\n')
    s = s[:a] + fx.rstrip('\n') + '\n' + s[b:]
    print('  обновлено')
else:
    s = s.rstrip('\n') + '\n' + fx.rstrip('\n') + '\n'
    print('  добавлено')

P.write_text(s, encoding='utf-8')
print('готово')
