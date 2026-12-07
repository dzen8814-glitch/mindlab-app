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

# --- правки по проходу 2 (7.12.2026)
R2 = [
    ('["a",{href:"tel:08001110111",', '["a",{href:{h:"hlTel"},', 1),
    ('["0800 111 0 111"]', '[{h:"hlNum"}]', 1),
    ('["Telefonseelsorge \\xB7 Германия \\xB7 бесплатно и круглосуточно"]', '[{h:"hlLab"}]', 1),
    ('["Номера подставятся по стране из анкеты"]', '[{h:"hlNote"}]', 1),
    ('isHelp:i==="help",back:A,', 'isHelp:i==="help",hlTel:(window.MLHelpline?window.MLHelpline():{}).tel||"tel:112",hlNum:(window.MLHelpline?window.MLHelpline():{}).num||"112",hlLab:(window.MLHelpline?window.MLHelpline():{}).lab||"",hlNote:(window.MLHelpline?window.MLHelpline():{}).note||"",back:A,', 1),
    ('style:"width:30px;height:30px;border:0;padding:0;background:transparent;display:flex;align-items:center;justify-content:center"', 'style:"width:30px;height:46px;border:0;padding:0;background:transparent;display:flex;align-items:center;justify-content:center"', None),
    ('String(s.answer).split(', 'String(s.answer).replace(/\\s*Ответ подготовлен с ИИ по базе MindLab\\.?/g,"").split(', 1),
    ("'Неделя была тяжёлой, и ты всё равно здесь.'", "((function(){try{return JSON.parse(localStorage.getItem('ml-seen')||'[]').length<5}catch(e){return false}})()?'Первая неделя только началась.':'Неделя была трудной, и ты всё равно здесь.')", 1),
    ('["Пройди анкету первого запуска, и здесь появятся твои цели и стартовые оценки"]', '["Стартовых оценок пока нет. Открой анкету и отметь на шкалах, что мешает: через 4 недели будет с чем сравнить"]', 1),
]
G = '?this.dayNum()>1?null:"guide":t.sheet'
if G in s:
    assert s.count(G) == 2
    a = s.index(G); s = s[:a] + '?(this.dayNum()>1||(this._g=this._g??(window.MLGuideSeen?window.MLGuideSeen("general"):!1)))?null:"guide":t.sheet' + s[a+len(G):]
    a = s.index(G); s = s[:a] + '?(this.dayNum()>1||(this._g=this._g??(window.MLGuideSeen?window.MLGuideSeen("focus"):!1)))?null:"guide":t.sheet' + s[a+len(G):]
    print('подсказка дня: один раз')
n2 = 0
for old, new, cnt in R2:
    if new in s: continue
    c = s.count(old)
    assert (c == cnt) if cnt else c >= 1, (old[:50], c)
    s = s.replace(old, new); n2 += 1
print('замен 2:', n2)

# --- 7.12.2026, решение Свята: без экрана «Помощь рядом» и без вопроса о стране
R3 = [
    ('l(r>=9?"help":"result")', 'l("result")', 1),
    ('"Так бывает, волна иногда спадает медленнее. Можно повторить дыхание или вернуться к делу и проверить себя через полчаса."', '"Так бывает, волна иногда спадает медленнее. Можно повторить дыхание или вернуться к делу и проверить себя через полчаса."+(r>=9?" Если совсем тяжело, позвони или напиши близкому человеку: с таким легче вдвоём.":"")', 1),
    ('this.setState({st:Math.min(9,i+1),err:!1})', 'this.setState({st:i===7?9:Math.min(9,i+1),err:!1})', 1),
    ('back:()=>this.setState({st:Math.max(0,i-1),err:!1}),next:R,nextLabel:', 'back:()=>this.setState({st:i===9?7:Math.max(0,i-1),err:!1}),next:R,nextLabel:', 1),
    ('"Шаг "+i+" из 8"', '"Шаг "+i+" из 7"', 1),
    ('let It=[1,2,3,4,5,6,7,8].map(', 'let It=[1,2,3,4,5,6,7].map(', 1),
    ('["Начать: шаг 1 из 8"]', '["Начать: шаг 1 из 7"]', 1),
    ('["8 коротких вопросов, около 3 минут. ', '["7 коротких вопросов, около 3 минут. ', 1),
    ('"Дальше: безопасность","Дальше: страна",', '"Дальше: безопасность","Дальше: твой первый день",', 1),
    ('["1 / 8"]', '["Анкета"]', 1),
    ('["лекарства и страна для номеров помощи"]', '["лекарства и добавки"]', 1),
    ('практика на 2 минуты и номера помощи для твоей страны', 'практика на 2 минуты, в любой момент', 1),
    (' Если очень тяжело, там же номера помощи для твоей страны."', '"', 1),
    ('там дыхание на 2 минуты и номера помощи для твоей страны.', 'там дыхание на 2 минуты и разбор тревожной мысли.', 1),
]
n3 = 0
for old, new, cnt in R3:
    if old not in s or (new in s and old in new): continue
    c = s.count(old)
    assert c == cnt, (old[:50], c)
    s = s.replace(old, new); n3 += 1
print('замен 3:', n3)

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
