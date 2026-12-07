"""Правки по виртуальным тестировщикам 1 (7.12.2026).
Запуск из корня репозитория: python3 tools/patch_vt1.py. Повторный запуск ничего не ломает.
1) «Мой день»: время дел по анкете и плану Дня 0 (модуль tools/ux_fixes3.js, MLSlotFix).
2) День 0: план сохраняется (ml-d0plan), шаг дня 1 заполнен и отмечен; тексты без «завтра».
3) Карта «что мешает» при всех нулях: честная подсказка вместо «три пункта подсвечены».
4) «Если [когда]» до выбора времени: подсказка.
5) Схема приёма: строка про недельный режим 5/2 и фенилпирацетам."""
import pathlib
HERE = pathlib.Path(__file__).parent
P = HERE.parent / 'app.js'
s = P.read_text(encoding='utf-8')

R = [
    ('dayTasks(){return this.dayData().tasks}',
     'dayTasks(){return window.MLSlotFix?window.MLSlotFix(this.dayData().tasks):this.dayData().tasks}', 2),
    ('c=()=>{if(i===5&&!g){this.setState({err:!0});return}l(i===0?4:i+1)}',
     'c=()=>{if(i===5&&!g){this.setState({err:!0});return}i===5&&window.MLD0Save&&window.MLD0Save(g,C,x,s);l(i===0?4:i+1)}', 1),
    ('(F?F[2]:"Если [когда]")+", то "+(C?a(C).replace(/^я\\s+/i,"").replace(/[.!]+$/,""):"начинаю первые 5 минут шага")+"."',
     '(F?(F[2]+", то "+(C?a(C).replace(/^я\\s+/i,"").replace(/[.!]+$/,""):"начинаю первые 5 минут шага")+"."):"Выбери, когда начнёшь, и здесь соберётся твой план.")', 1),
    ('Осталось два коротких дела, и завтра начнётся первая неделя.', 'Осталось два коротких дела, и начнётся первая неделя.', 1),
    ('Завтра они появятся в твоём дне.', 'Дальше они будут в твоём дне.', 1),
    ('Завтра начинается первая неделя. Твой план уже стоит в цепочке дня:', 'Первая неделя началась. Твой план уже стоит в цепочке дня:', 1),
    ('["План"]]," ",["span",{class:"ml-w",style:"--i:1"},["на"]]," ",["span",{class:"ml-w",style:"--i:2"},["завтра"]]',
     '["План"]]," ",["span",{class:"ml-w",style:"--i:1"},["первого"]]," ",["span",{class:"ml-w",style:"--i:2"},["шага"]]', 1),
    ('"План на завтра"', '"План первого шага"', 1),
    ('["Это сводка твоих ответов: сверху то, что мешает сильнее всего. Три главных пункта подсвечены, с них начнём."]',
     '[{h:"mapHint"}]', 1),
    ('map:G,',
     'mapHint:B.length?"Это сводка твоих ответов: сверху то, что мешает сильнее всего. Три главных пункта подсвечены, с них начнём.":"Ты везде поставил 0. Если правда ничего не мешает, отлично, начнём с общего курса. Если что-то всё же мешает, вернись назад и подвинь ползунки: через 4 недели будет с чем сравнить.",map:G,', 1),
    ('," ",["div",{style:"margin-top:14px;display:flex;flex-direction:column;gap:8px"},[["sc-if",{value:{h:"ok"}},[["button",{class:"wf",type:"button",onClick:{h:"addDay"}',
     '," ",["sc-if",{value:{h:"ok"}},[["div",{class:"fin",style:"margin-top:12px;border-radius:14px;padding:10px 13px;border:1px solid rgba(0,209,230,.25);background:rgba(0,209,230,.05);font-size:12.5px;line-height:1.45;color:#C9CDD2"},["По неделям стандарт MindLab 5/2: пять дней приёма, два дня отдыха. Если стимуляция быстро приедается, админ подберёт другой вариант. Фенилпирацетам идёт по своей схеме."]]]]," ",["div",{style:"margin-top:14px;display:flex;flex-direction:column;gap:8px"},[["sc-if",{value:{h:"ok"}},[["button",{class:"wf",type:"button",onClick:{h:"addDay"}', 1),
]
n = 0
for old, new, cnt in R:
    if new in s:
        continue
    c = s.count(old)
    assert c == cnt, (old[:50], c)
    s = s.replace(old, new); n += 1
print('замен:', n)

fx = (HERE / 'ux_fixes3.js').read_text(encoding='utf-8')
mark = ';(function () {\n  // MindLab UX-правки 3'
if mark in s:
    a = s.index(mark); b = s.index('})();\n', a) + len('})();\n')
    s = s[:a] + fx.rstrip('\n') + '\n' + s[b:]
    print('модуль обновлён')
else:
    s = s.rstrip('\n') + '\n' + fx.rstrip('\n') + '\n'
    print('модуль добавлен')
P.write_text(s, encoding='utf-8')
