# MindLab: выгрузка статистики Mini App для дашборда в Claude.
# Берёт отчёты Яндекс Метрики (счётчик 114839246) и список вопросов Платону
# (сервер mindlab-bot, доступ по тому же токену), и пишет JSON-файлы {rows, meta} в папку out.
# Токен Метрики (только чтение) передаётся через переменную окружения MT и никуда не записывается.
# Запуск: MT=<токен> python3 mindlab_stats.py out
import json, os, sys, urllib.request, urllib.parse, datetime

COUNTER = 114839246
API = 'https://api-metrika.yandex.net'
Q_API = 'https://mindlab-bot.dzen8814.workers.dev/api/qlist'
TOKEN = os.environ['MT']
OUT = sys.argv[1] if len(sys.argv) > 1 else 'out'
os.makedirs(OUT, exist_ok=True)
CODE = open(__file__, encoding='utf-8').read()
NOW = datetime.datetime.now(datetime.timezone(datetime.timedelta(hours=3))).strftime('%Y-%m-%d %H:%M')


def get(url, params=None):
    if params:
        url += '?' + urllib.parse.urlencode(params)
    req = urllib.request.Request(url, headers={'Authorization': 'OAuth ' + TOKEN})
    with urllib.request.urlopen(req, timeout=60) as r:
        return json.loads(r.read().decode('utf-8'))


def report(dims, metrics, date1='29daysAgo', date2='today', sort=None, limit=500, filters=None):
    p = {'ids': COUNTER, 'dimensions': ','.join(dims), 'metrics': ','.join(metrics), 'date1': date1, 'date2': date2,
         'limit': limit, 'accuracy': 'full', 'lang': 'ru'}
    if sort: p['sort'] = sort
    if filters: p['filters'] = filters
    d = get(API + '/stat/v1/data', p)
    rows = []
    for x in d.get('data', []):
        row = {}
        for name, v in zip(dims, x['dimensions']):
            row[name.split(':')[-1]] = v.get('name')
        for name, v in zip(metrics, x['metrics']):
            row[name.split(':')[-1]] = round(v, 2) if isinstance(v, float) else v
        rows.append(row)
    return rows, d.get('totals', [])


def save(name, rows, note):
    meta = [{'label': 'mindlab_stats.py', 'value': CODE, 'type': 'code', 'lang': 'python'},
            {'label': 'Источник', 'value': note}, {'label': 'Выгружено', 'value': NOW + ' (МСК)'}]
    with open(os.path.join(OUT, name + '.json'), 'w', encoding='utf-8') as f:
        json.dump({'rows': rows, 'meta': meta}, f, ensure_ascii=False)
    print(name, len(rows))


# 1. По дням за 30 дней
today = datetime.date.today()
days, _ = report(['ym:s:date'], ['ym:s:users', 'ym:s:newUsers', 'ym:s:visits', 'ym:s:pageviews', 'ym:s:avgVisitDurationSeconds'],
                 sort='ym:s:date')
have = {r['date']: r for r in days}
daily = []
for i in range(29, -1, -1):
    d = (today - datetime.timedelta(days=i)).isoformat()
    r = have.get(d, {})
    daily.append({'date': d, 'users': r.get('users', 0), 'newUsers': r.get('newUsers', 0), 'visits': r.get('visits', 0),
                  'pageviews': r.get('pageviews', 0), 'avgSec': r.get('avgVisitDurationSeconds', 0)})
save('daily', daily, 'Яндекс Метрика, счётчик 114839246: люди, новые, визиты, просмотры экранов, среднее время визита по дням')

# 2. Итоги за периоды (сегодня, 7 и 30 дней) и за прошлые 7 дней для сравнения
summary = []
for label, d1, d2 in [('Сегодня', 'today', 'today'), ('7 дней', '6daysAgo', 'today'), ('Прошлые 7 дней', '13daysAgo', '7daysAgo'), ('30 дней', '29daysAgo', 'today')]:
    _, t = report(['ym:s:date'], ['ym:s:users', 'ym:s:newUsers', 'ym:s:visits', 'ym:s:avgVisitDurationSeconds', 'ym:s:pageDepth'], date1=d1, date2=d2)
    t = t or [0, 0, 0, 0, 0]
    summary.append({'period': label, 'users': int(t[0]), 'newUsers': int(t[1]), 'returning': max(0, int(t[0]) - int(t[1])),
                    'visits': int(t[2]), 'avgSec': round(t[3]), 'depth': round(t[4], 1)})
save('summary', summary, 'Яндекс Метрика: итоги за сегодня, 7 дней, прошлые 7 дней и 30 дней')

# 3. Экраны (заголовок страницы = название экрана; шаги — «… · шаг N»), 30 дней
screens, _ = report(['ym:pv:title'], ['ym:pv:pageviews', 'ym:pv:users'], sort='-ym:pv:pageviews')
for r in screens:
    r['screen'] = r.pop('title') or '(без названия)'
save('screens', screens, 'Яндекс Метрика: просмотры экранов и шагов за 30 дней (люди и просмотры)')

# 4. Цели (действия в приложении), 30 дней
goals = get(API + '/management/v1/counter/%d/goals' % COUNTER).get('goals', [])
grows = []
ids = [g for g in goals if g.get('type') == 'action']
for i in range(0, len(ids), 10):
    part = ids[i:i + 10]
    mets = []
    for g in part:
        mets += ['ym:s:goal%dreaches' % g['id'], 'ym:s:goal%dusers' % g['id']]
    _, t = report(['ym:s:date'], mets)
    t = t or [0] * len(mets)
    for k, g in enumerate(part):
        grows.append({'action': g['name'], 'goal': g['conditions'][0]['url'] if g.get('conditions') else '',
                      'times': int(t[2 * k]), 'people': int(t[2 * k + 1])})
grows.sort(key=lambda r: -r['times'])
save('actions', grows, 'Яндекс Метрика: цели (JS-события приложения) за 30 дней — сколько раз и сколько людей')

# 5. Подробности действий (параметры: событие → поле → значение), 30 дней
try:
    det, _ = report(['ym:s:paramsLevel2', 'ym:s:paramsLevel3', 'ym:s:paramsLevel4'], ['ym:s:sumParams', 'ym:s:users'],
                    filters="ym:s:paramsLevel1=='события'", sort='-ym:s:users')
    det = [{'event': r['paramsLevel2'], 'field': r['paramsLevel3'], 'value': r['paramsLevel4'], 'count': r['sumParams'], 'people': r['users']}
           for r in det if r.get('paramsLevel3') not in (None, 'режим') or r.get('paramsLevel2') == 'Режим выбран']
except Exception as e:
    det = []
    print('params:', e)
save('details', det, 'Яндекс Метрика: параметры событий за 30 дней (режим, игра, приём, товар и т.д.)')

# 6. Откуда пришли (метка startapp → utm_campaign), 30 дней
src, _ = report(['ym:s:UTMCampaign'], ['ym:s:users', 'ym:s:visits'], sort='-ym:s:users')
for r in src:
    r['source'] = r.pop('UTMCampaign') or '(без метки)'
save('sources', src, 'Яндекс Метрика: метка startapp в ссылке на приложение (utm_campaign) за 30 дней')

# 7. Устройства, 30 дней
dev, _ = report(['ym:s:operatingSystemRoot'], ['ym:s:users'], sort='-ym:s:users')
for r in dev:
    r['os'] = r.pop('operatingSystemRoot') or 'другое'
save('devices', dev, 'Яндекс Метрика: операционная система за 30 дней')

# 8. Вопросы Платону (наш сервер, без имён): все, что люди написали сами, и «не то» на ответ
req = urllib.request.Request(Q_API, headers={'Authorization': 'OAuth ' + TOKEN, 'User-Agent': 'mindlab-stats/1.0'})
with urllib.request.urlopen(req, timeout=60) as r:
    qs = json.loads(r.read().decode('utf-8')).get('rows', [])
def how(r):
    k, a = r.get('kind'), r.pop('ans', None) or ''
    if k == 'wrong':
        return 'ответ не подошёл'
    if k == 'ask' and a == 'ai':
        return 'ответил ИИ'
    if k == 'ask' and a.startswith('t:'):
        return 'ответ из базы: ' + a[2:]
    return 'не понял'
for r in qs:
    r['kind'] = how(r)
save('questions', qs, 'Сервер mindlab-bot: вопросы Платону, которые люди написали сами, и как он ответил (без имени и Telegram ID), последние 2000')
