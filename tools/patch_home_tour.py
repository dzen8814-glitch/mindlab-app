#!/usr/bin/env python3
"""Главная без дублей + знакомство с Главной от Платона (5.12.2026).

Запуск: python3 tools/patch_home_tour.py app.js
Безопасен при повторе: уже сделанные правки пропускает.
"""
import re, sys, pathlib

P = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else 'app.js')
s = P.read_text(encoding='utf-8')
HERE = pathlib.Path(__file__).parent


def variants(t):
    """Строка как есть и в виде \\uXXXX (в сборке встречаются оба вида)."""
    out = [t]
    lo = ''.join(c if ord(c) < 128 else '\\u%04x' % ord(c) for c in t)
    up = ''.join(c if ord(c) < 128 else '\\u%04X' % ord(c) for c in t)
    for v in (lo, up):
        if v not in out:
            out.append(v)
    # \xAB \xBB \xB7 у esbuild
    x = ''.join('\\x%02X' % ord(c) if 0x80 <= ord(c) <= 0xFF else (c if ord(c) < 128 else '\\u%04x' % ord(c)) for c in t)
    if x not in out:
        out.append(x)
    x2 = ''.join('\\x%02X' % ord(c) if 0x80 <= ord(c) <= 0xFF else c for c in t)
    if x2 not in out:
        out.append(x2)
    return out


def rep(old, new, done_marker=None, count=1):
    global s
    if (done_marker and done_marker in s) or (not done_marker and new in s and not any(v in s for v in variants(old))):
        print('  уже есть:', (done_marker or new)[:50])
        return
    for v in variants(old):
        n = s.count(v)
        if n == count:
            s = s.replace(v, new)
            print('  ok:', old[:60])
            return
        if n:
            raise SystemExit('нашлось %d вместо %d: %r' % (n, count, old[:80]))
    raise SystemExit('не найдено: %r' % old[:80])


print('1. Главная: пока «Старт» не пройден, остальные карточки скрыты')
rep('["div",{class:"ml-hero"', '["sc-if",{value:{h:"restOn"}},[["div",{class:"ml-hero","data-r":"1"', done_marker='"data-r":"')
# конец блока: ссылка на разминку стоит прямо перед capBot
m = re.search(r'(\["a",\{class:"fx fx-row",href:"games-hub\.dc\.html".*?\]\]\]\]\]\])(," ",\["sc-if",\{value:\{h:"capBot"\}\})', s)
if '"data-r":"2"' not in s:
    if not m:
        raise SystemExit('не найден конец блока разминки')
    s = s[:m.end(1)] + ']]' + s[m.start(2):]
    s = s.replace('"data-r":"1"', '"data-r":"2"', 1)
    print('  ok: обёртка restOn закрыта')
rep('capTop:ML_B&&ML_V.hasCap,', 'restOn:!ML_V.stOn,capTop:ML_B&&ML_V.hasCap,', done_marker='restOn:!ML_V.stOn')

print('2. Одна цифра времени')
rep('Старт · 3 шага · около 3 минут', 'Первый день · 3 шага')
rep('Быстро, за 1–5 минут', 'Ещё на сегодня')
rep('num:30,unit:"СЕК"', 'num:2,unit:"МИН"')

print('3. Колесо режимов: по 3 пункта')
rep('rows:[["01","Схемы приёма","что и когда принимать"],["02","Как ты сегодня?","ползунки самочувствия"],["03","Тест реакции","внимание за 30 секунд"],["04","Запас","на сколько дней хватит банки"],["05","Статьи","нейробиология и исследования"],["06","Каталог и заказ","цены и заказ"]]',
    'rows:[["01","Схема приёма","что и когда принимать"],["02","Дневник","три шкалы вечером, 15 секунд"],["03","Знания и каталог","статьи, стеки и цены"]]')
rep('rows:[["01","Мой день","шаг к цели, 5 минут, итог дня"],["02","Практики","дыхание, мысли, медитация"],["03","Тревожно?","помощь, когда накрыло"],["04","Фокус и СДВГ","трек на 4 недели"],["05","Курс 6 недель","от простого к сложному"],["+","Плюс всё из режима «Биохакер»",""]]',
    'rows:[["01","Мой день","один шаг к цели на 5 минут"],["02","Практики","дыхание, мысли, «Тревожно?»"],["03","Курс 6 недель","от простого к сложному"],["+","Плюс всё из режима «Биохакер»",""]]')

print('4. «Мой стек»: ничего не отмечено заранее')
rep('p=t.stack||"yin",g=t.own||{ani:!0,cdp:!0}', 'p=t.stack||"",g=t.own||{}')
rep('if(y==="ready")c=l.find(j=>j.id===p),s=c.p,d=c.ov||{};', 'if(y==="ready")c=l.find(j=>j.id===p)||null,s=c?c.p:[],d=c&&c.ov||{};')
rep('(o.mode!==r.mode||o.stack!==r.stack||o.own!==r.own)&&(this.mlWrite("ml-stack",{mode:o.mode||"ready",stack:o.stack||"yin",own:o.own||{ani:!0,cdp:!0},inDay:!1}),o.added&&this.setState({added:!1}))',
    '(o.mode!==r.mode||o.stack!==r.stack||o.own!==r.own)&&(((o.mode||"ready")==="ready"?!!o.stack:Object.keys(o.own||{}).some(x=>(o.own||{})[x]))&&this.mlWrite("ml-stack",{mode:o.mode||"ready",stack:o.stack||"",own:o.own||{},inDay:!1}),o.added&&this.setState({added:!1}))')
rep('stack:t.stack||"yin",own:t.own||{}', 'stack:t.stack||"",own:t.own||{}')
rep('build:()=>{if(!s.length){this.setState({err:!0});return}', 'errTxt:y==="ready"?"Выбери стек из списка":"Отметь хотя бы один препарат",build:()=>{if(!s.length){this.setState({err:!0});return}', done_marker='errTxt:y===')
if '{h:"errTxt"}' not in s:
    base = s.index('"stack-builder":{title:')
    m = re.compile(r'(\["sc-if",\{value:\{h:"err"\}\},\[\["span",\{class:"fin",role:"alert",style:(?:"[^"]*"|\{i:\[[^\]]*\]\})\},\[)("[^"]*")').search(s, base)
    if not m or m.start() - base > 40000:
        raise SystemExit('не найден текст ошибки в «Мой стек»')
    s = s[:m.start(2)] + '{h:"errTxt"}' + s[m.end(2):]
    print('  ok: текст ошибки зависит от режима')
# ссылка для тех, у кого капсул пока нет
NOCAP = ('["sc-if",{value:{h:"isBio"}},[["a",{href:"sg-catalog.dc.html","data-n":"1",style:"display:inline-flex;align-items:center;min-height:44px;margin-top:2px;'
         'font-size:14px;color:#00D1E6;text-decoration:none"},["Капсул пока нет? Стеки и цены в Каталоге →"]]]]," ",')
if '"data-n":"1"' not in s:
    m = re.search(r'Отметь купленное, и схема по времени соберётся сама\."\]\]," ",', s)
    if not m:
        for v in variants('Отметь купленное, и схема по времени соберётся сама."]]," ",')[1:]:
            i = s.find(v)
            if i > -1:
                m = (i, i + len(v)); break
        else:
            raise SystemExit('не найден подзаголовок «Какой у тебя стек?»')
        end = m[1]
    else:
        end = m.end()
    s = s[:end] + NOCAP + s[end:]
    print('  ok: ссылка «Капсул пока нет?»')

print('5. Приветствие Платона уступает знакомству с Главной')
rep('if(!ge("ml-lab-hello")&&!(window.MLBioIntroPending&&window.MLBioIntroPending())){',
    'if(!ge("ml-lab-hello")&&!(window.MLBioIntroPending&&window.MLBioIntroPending())&&!(window.MLTourPending&&window.MLTourPending())){',
    done_marker='window.MLTourPending&&window.MLTourPending())){')

print('6. Знакомство с Главной')
tour = (HERE / 'home_tour.js').read_text(encoding='utf-8')
if 'if (window.MLHomeTour) return;' in s:
    a = s.index(';(function () {\n  // Знакомство с Главной')
    b = s.index('})();\n', a) + len('})();\n')
    s = s[:a] + tour.rstrip('\n') + '\n' + s[b:]
    print('  обновлено')
else:
    s = s.rstrip('\n') + '\n' + tour.rstrip('\n') + '\n'
    print('  добавлено')

P.write_text(s, encoding='utf-8')
print('готово')
