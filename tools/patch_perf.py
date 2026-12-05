#!/usr/bin/env python3
"""Ускорение Mini App без потери качества (tg-0.17.4, 5.12.2026).

Запуск: python3 tools/patch_perf.py app.js
Безопасен при повторе.

1. Русские буквы и типографские знаки в app.js из вида \\uXXXX в обычные символы
   (UTF-8). Смысл кода не меняется, файл меньше примерно на треть, телефон быстрее
   его разбирает. Скрипты правок (variants / jsrep.pat) понимают оба вида.
2. Модель Платона (lab/model.onnx ≈ 29 МБ и движок .wasm ≈ 15 МБ) сохраняется в
   Cache Storage и скачивается один раз, а не при каждом открытии чата после
   очистки кэша браузера. Если файл на сервере поменялся (другой ETag), новая
   версия подтягивается в фоне и используется со следующего раза.
3. Модель грузится не при открытии чата, а когда человек начинает писать свой
   вопрос (фокус в поле ввода). Кто жмёт только готовые вопросы, 24 МБ не качает.
   Если модель уже в кэше телефона, она поднимается сразу при открытии чата.
"""
import re, sys, pathlib

P = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else 'app.js')
s = P.read_text(encoding='utf-8')
before = len(s.encode('utf-8'))

# --- 1. \uXXXX → символ -------------------------------------------------------
def ok(cp):
    return (0x0400 <= cp <= 0x04FF or cp in (0x00AB, 0x00BB, 0x00B7, 0x00B0, 0x00D7, 0x00A9,
            0x2116, 0x2190, 0x2191, 0x2192, 0x2193, 0x2212, 0x2248, 0x2264, 0x2265, 0x2022, 0x2026,
            0x2122, 0x20BD) or 0x2010 <= cp <= 0x201E)

pat = re.compile(r'(\\+)u([0-9a-fA-F]{4})')
def sub(m):
    bs, cp = m.group(1), int(m.group(2), 16)
    if len(bs) % 2 == 1 and ok(cp):
        return bs[:-1] + chr(cp)
    return m.group(0)
s2 = pat.sub(sub, s)
print('1. \\uXXXX → символы: %d замен' % (len(pat.findall(s)) - len(pat.findall(s2))))
s = s2

# --- 2–3. Модель Платона: кэш и ленивая загрузка ------------------------------
HELP = (';(function(){'
        # __mlCached(url): ArrayBuffer из Cache Storage, иначе сеть + сохранить.
        'var C="ml-lab-v1";'
        'function net(u){return fetch(u,{cache:"no-cache"}).then(function(r){if(!r.ok)throw new Error(r.status);return r})}'
        'window.__mlCached=function(u){'
        'if(!window.caches)return net(u).then(function(r){return r.arrayBuffer()});'
        'return caches.open(C).then(function(c){return c.match(u).then(function(h){'
        'if(h){'
        # фон: если на сервере другая версия файла, обновим кэш на следующий раз
        'setTimeout(function(){fetch(u,{method:"HEAD",cache:"no-cache"}).then(function(r){var a=r.headers.get("etag"),b=h.headers.get("etag");'
        'if(r.ok&&a&&b&&a!==b)net(u).then(function(n){return c.put(u,n)}).catch(function(){})}).catch(function(){})},8000);'
        'return h.arrayBuffer()}'
        'return net(u).then(function(r){var k=r.clone();c.put(u,k).catch(function(){});return r.arrayBuffer()})'
        '})}).catch(function(){return net(u).then(function(r){return r.arrayBuffer()})})};'
        # модель уже на телефоне? тогда грузим сразу при открытии чата
        'window.__mlSemWarm=function(){try{var u=new URL("lab/model.onnx",location.href).href;'
        'if(!window.caches)return;caches.open(C).then(function(c){return c.match(u)}).then(function(h){if(h&&window.MLSem)window.MLSem.load()}).catch(function(){})}catch(e){}};'
        # начал писать свой вопрос → грузим
        'document.addEventListener("focusin",function(e){var t=e.target;if(t&&t.classList&&t.classList.contains("lb-in")&&window.MLSem&&!window.MLSem.ready)try{window.MLSem.load()}catch(x){}},!0);'
        '})();\n')

if 'window.__mlCached=' not in s:
    s = HELP + s
    print('2. помощник кэша добавлен')
else:
    a = s.index(';(function(){var C="ml-lab-v1";')
    b = s.index('})();\n', a) + len('})();\n')
    s = s[:a] + HELP + s[b:]
    print('2. помощник кэша обновлён')

OLD = 'D.env.wasm.wasmPaths=s,t=await D.InferenceSession.create(s+"model.onnx",{executionProviders:["wasm"],graphOptimizationLevel:"all"})'
NEW = ('D.env.wasm.wasmPaths=s,D.env.wasm.wasmBinary=await window.__mlCached(s+"ort-wasm-simd-threaded.wasm"),'
       't=await D.InferenceSession.create(new Uint8Array(await window.__mlCached(s+"model.onnx")),{executionProviders:["wasm"],graphOptimizationLevel:"all"})')
if NEW in s:
    print('   модель из кэша: уже есть')
elif s.count(OLD) == 1:
    s = s.replace(OLD, NEW); print('   модель и движок из кэша: ok')
else:
    raise SystemExit('не найдена загрузка модели')

OLDV = 'fetch(s+"vocab.txt").then(m=>m.text())'
NEWV = 'window.__mlCached(s+"vocab.txt").then(m=>new TextDecoder().decode(m))'
if NEWV in s:
    print('   словарь из кэша: уже есть')
elif s.count(OLDV) == 1:
    s = s.replace(OLDV, NEWV); print('   словарь из кэша: ok')
else:
    raise SystemExit('не найдена загрузка словаря')

OLDL = 'try{window.MLSem&&window.MLSem.load()}catch{}'
NEWL = 'try{window.__mlSemWarm&&window.__mlSemWarm()}catch{}'
if NEWL in s:
    print('3. ленивая загрузка: уже есть')
elif s.count(OLDL) == 1:
    s = s.replace(OLDL, NEWL); print('3. модель грузится, когда человек пишет свой вопрос: ok')
else:
    raise SystemExit('не найден запуск модели в чате')

P.write_text(s, encoding='utf-8')
after = len(s.encode('utf-8'))
print('размер app.js: %.2f → %.2f МБ' % (before / 1e6, after / 1e6))
