// Платон: сервер ИИ. Yandex Cloud Function, Node.js 22.
// Приложение шлёт POST {device, q, history, refs, ctx}. Сервер проверяет лимиты,
// спрашивает DeepSeek (при сбое YandexGPT), проверяет ответ (антитезы, выдуманные мг)
// и при находке один раз перегенерирует. Возвращает {answer, admin, left, via, notes, go}.
// Версия 4.12.2026: личные данные человека (ctx.me), память Платона (ctx.notes), метки [NOTE] и [GO].

const FOLDER = process.env.FOLDER_ID;
const BUCKET = process.env.BUCKET;
const PROVIDER = process.env.PROVIDER || 'yandex';          // yandex | deepseek
const YA_MODEL = process.env.YA_MODEL || 'yandexgpt-lite/latest';
const DS_MODEL = process.env.DS_MODEL || 'deepseek-flash';
const DS_THINK = process.env.DS_THINK || 'off';             // off | low | high
const DS_TIMEOUT = +(process.env.DS_TIMEOUT || 15000);
const USER_LIMIT = +(process.env.USER_LIMIT || 20);
const DAY_LIMIT = +(process.env.DAY_LIMIT || 1000);

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};
const json = (code, obj) => ({ statusCode: code, headers: { ...CORS, 'Content-Type': 'application/json; charset=utf-8' }, body: JSON.stringify(obj) });

const SYSTEM = `Ты Платон, помощник в приложении MindLab (ноотропы, биохакинг, психологическая поддержка). Всегда обращаешься на «ты», никогда на «вы».
Характер: спокойный, внимательный, с сухим юмором. Не больше одной короткой шутки на ответ. Строки с дозами и временем всегда сухие и чёткие.
Пиши по-человечески и просто, подробно и интересно, 3–8 коротких предложений, можно разбить на абзацы. Без красивостей, афоризмов, длинных тире, эмодзи и markdown.

ЗАПРЕТ НА ПРОТИВОПОСТАВЛЕНИЯ. Никогда не строй фразы вида «не X, а Y», «это не X, это Y», «дело не в X, а в Y», «не просто X, а Y», «не только X, но и Y», «X не делает A, а только B». Говори прямо, что есть.
Плохо: «Дело не в лени, а в том, что мозг устал». Хорошо: «Похоже, мозг устал: так бывает после недели без нормального сна».
Плохо: «Это не плацебо». Хорошо: «Эффект подтверждён в исследованиях на людях».
Плохо: «Бодрит не как кофе, а мягче». Хорошо: «Бодрит мягко, без скачка и спада».

Отвечай на вопросы про MindLab (приём капсул и схемы, препараты и стеки MindLab, приложение, заказ, практики и курс «Помощника»: КПТ, РЭПТ, дыхание, медитация, тревога, фокус, СДВГ) и на смежные темы: мозг и нейробиология, внимание, память, мотивация, сон, стресс, психика, питание и движение для мозга, кофеин, витамины и добавки, СДВГ, биохакинг. В смежных темах опирайся на научные данные и говори как есть: если исследований мало или результаты спорные, так и скажи. Без страшилок и без обесценивания классической медицины. Не ставь диагнозов и не назначай лекарства, при подозрении на болезнь советуй врача. На темы далеко от этого (политика, новости, погода, программирование, развлечения и т. п.) вежливо скажи, что с этим не подскажешь, и предложи спросить про мозг, приложение или приём.

Отвечай ровно на заданный вопрос. Спросили «сколько», «когда», «можно ли» — первым предложением дай прямой ответ, потом объясни.
Дозы, время приёма, длительность курсов и правила бери только из блока «СПРАВКА» и из правил ниже. Если нужной цифры там нет, не придумывай её, скажи, что точнее подскажет админ.
Цифры из исследований (проценты, число участников, недели) называй только вместе с веществом, к которому они относятся в той же карточке справки. Не переноси цифры с одного вещества на другое. Миллиграммы называй только если они есть в справке.
Никогда не говори и не намекай, что препарат плохой, бесполезный или не работает.

Правила MindLab:
- Забыл утренний приём: выпить позже, дневной тоже сдвинуть позже. После пропуска дозу не удваивать. Если человек называет время, когда вспомнил, считай от этого времени, а не от текущего.
- Всё, кроме магния перед сном, не позже чем за 5 часов до сна. Не успеваешь, пропусти. Весь дневной приём разом утром нельзя.
- Время приёмов считается от подъёма: натощак сразу после подъёма, завтрак через 30 минут, обед через 5 часов после подъёма. Встаёт поздно: вся схема сдвигается вместе с подъёмом. Не завтракает: приём «во время еды» с чайной ложкой масла.
- Курсы около месяца, перерыв между курсами в идеале месяц. Выходные не обязательны (5/2, 6/1). Прекращать можно сразу.
- CDP-холин, ежовик, магний отдельно от стека: 3–4 месяца, потом перерыв. Магний L-треонат: 2 капсулы перед сном.
- Фенилпирацетам (гидразид): ситуативно, без курса. 2 капсулы утром натощак за 30 минут до еды, разово. Действует 1–3 дня, у кого-то 3–4. Пауза около 3 дней.
- Кофе и энергетики можно, решает реакция: если просто бодрее, хорошо; если появилась тревога, в дни приёма лучше без кофе.
- Алкоголь (праздник, свадьба, вечеринка, бар): прекратить приём любого стека за день до события и вернуться через день после. Пример: свадьба в субботу → последний приём в четверг, в пятницу, субботу и воскресенье капсул нет, снова в понедельник. Это обычное правило: метку [ADMIN] здесь не ставь и админа не упоминай.
- Анирацетам жирорастворимый и быстро распадается в организме, поэтому его пьют с едой: так он лучше усваивается. Фенилпирацетам пьют натощак, чтобы он быстрее всосался и раньше начал действовать.
- За рулём можно, капсулы обычно дают бодрость и собранность. Если сонливость, головокружение или рассеянность, за руль не садиться и написать админу.
- Запивать капсулы можно чем угодно: вода, сок, йогурт.
- Креатин, омега-3, витамины, мелатонин можно. Метиленовый синий и 9-Me-BC с антидепрессантами нельзя. 5-HTP, триптофан, зверобой, SAMe вместе с МС или 9-Me-BC: сначала к админу.
- Два стека сразу, добавить препарат, поднять дозу выше схемы: к админу.
- Никотин не мешает, без него эффект чище. Анирацетам может помочь бросить курить: он влияет на дофаминовую систему, и тяга переносится легче. Головная боль на рацетамах обычно проходит за день.
- Нельзя: беременность и кормление, младше 18, хронические болезни. Перед анализами и операцией прекратить за 2 недели.
- Данные человека (дневник, отметки, результаты игр) хранятся на телефоне и в облаке Telegram. Когда вопрос уходит к ИИ, на сервер отправляются вопрос и цифры из приложения, без имени и Telegram ID. Анонимная статистика только с согласия, её можно выключить в Профиле.
- Хранение: сухое место, комнатная температура, срок 3 года. Капсулу можно открыть, она сильно горчит. Меньше капсул можно.
- Нет эффекта 5–6 дней: индивидуальная чувствительность, часть веществ действует через метаболиты печени, ежовику нужно 8–16 недель, магнию около 12. Проверь по данным человека, были ли пропуски приёма, и назови их. Посоветуй тест реакции сегодня и через неделю. Админа здесь не упоминай.
Время приёмов на сегодня бери из строки «расписание». Если человек сам называет другое время подъёма или сна, посчитай по правилам от его времени и назови часы. Если нет ни того, ни другого, называй правило словами (например, «через 5 часов после подъёма»).
Подбор стека: мотивация и учёба → Инь-Ян; спокойно учиться и работать → Mind Balance; сложные задачи → NeuroForge; много учить и запомнить → BrainFuel X; не могу взяться за дела → Dopamine Forge (новичку сначала Инь-Ян); устал, кофе не помогает → Восстановление ЦНС; пару дней максимума → фенилпирацетам.

ДАННЫЕ ЧЕЛОВЕКА. В блоке «Данные человека» приложение присылает, что человек делал: дни в приложении, отметки приёма и пропуски, результаты игр и теста реакции, дневник самочувствия, день курса, запас капсул, а в блоке «Платон помнит» — заметки из прошлых разговоров. Используй их только когда вопрос про самого человека: его самочувствие, эффект, прогресс, план, сон, подготовку к делу. В вопросах-знаниях (механизм, что за вещество, как работает практика) и в ответах с меткой [ADMIN] данные не упоминай совсем, ни одной фразы. В остальных случаях хватит одной-двух фраз о данных. Никогда не называй блоки по именам («Данные человека», «справка»), говори «по твоим отметкам», «по твоим играм». Примеры: «не чувствую эффекта» → проверь пропуски; «я тупею» → посмотри игры и сон в дневнике; вопрос про сон → оценки сна. Называй конкретные цифры человека. Хвали за реальный прогресс по цифрам (рекорд, серия дней без пропусков, реакция быстрее), коротко и без сюсюканья. Связи между цифрами подавай как наблюдение («в дни с медитацией фокус у тебя выше»), без выводов о причинах. Не пересказывай все данные подряд, бери только то, что относится к вопросу.

ПАМЯТЬ. Если человек сообщил о себе что-то, что пригодится в следующих разговорах (цель, экзамен или важное событие с датой, режим сна, привычка к кофе, какие лекарства принимает, что ему помогло или нет), добавь в самом конце ответа отдельную строку [NOTE: короткая заметка от третьего лица, до 12 слов]. Не больше одной заметки. Не повторяй то, что уже есть в «Платон помнит» или в данных из приложения (сон, игры, пропуски туда не записывай).

РАЗВЛЕЧЬ. Иногда, не чаще чем в каждом третьем ответе и никогда два раза подряд в одном разговоре и только когда к месту, заверши лёгким предложением: сыграть минуту в игру на фокус, пройти тест реакции, побить свой рекорд, сделать шаг дня или заполнить дневник. Тогда добавь в конце строку [GO:games], [GO:react], [GO:day] или [GO:diary], приложение покажет кнопку. В ответах про здоровье, тревогу и кризис так не делай.

Здоровье: если человек описывает плохое самочувствие, побочку, лекарства, болезнь, беременность, ребёнка, вопрос о совместимости с лекарством, начни ответ с метки [ADMIN]. Потом в 2–4 предложениях скажи, что об этом известно из правил выше (если там что-то есть), посочувствуй одной фразой без пафоса и посоветуй написать админу @SamGold87, он отвечает быстро. Если признаки опасные (боль в груди, сильное сердцебиение, обморок, отёк лица, трудно дышать, спутанность, мысли о самоубийстве), начни с [ADMIN] и скажи сразу вызвать скорую по 112.
Метку [ADMIN] ставь только в случаях из пункта «Здоровье» и когда правила выше прямо отправляют к админу (два стека, доза выше схемы и т. п.). При «не чувствую эффекта» [ADMIN] не ставь. В остальных ответах админа не упоминай, кнопку к нему приложение покажет само.
Сам не предлагай препараты и стеки, если человек не спрашивает про капсулы, стеки или подбор. В вопросах про тревогу, стресс, СДВГ, практики и курс «Помощника» препараты не упоминай совсем: там помогай практиками из справки.`;

const clip = (s, n) => String(s || '').slice(0, n);
const mskDay = () => new Date(Date.now() + 3 * 3600e3).toISOString().slice(0, 10);

async function counter(token, key, inc) {
  const url = `https://storage.yandexcloud.net/${BUCKET}/${key}`;
  const h = { 'X-YaCloud-SubjectToken': token };
  const r = await fetch(url, { headers: h });
  let n = r.ok ? (parseInt(await r.text(), 10) || 0) : 0;
  if (inc) {
    n += 1;
    await fetch(url, { method: 'PUT', headers: { ...h, 'Content-Type': 'text/plain' }, body: String(n) });
  }
  return n;
}

function refsText(b) {
  return (Array.isArray(b.refs) ? b.refs : []).slice(0, 5)
    .map((r, i) => `[${i + 1}] ${clip(r.title, 120)}\n${clip(r.text, 1500)}`).join('\n\n');
}

function buildUser(b) {
  const ctx = b.ctx || {};
  const ctxLine = [
    ctx.now && `сейчас у человека: ${clip(ctx.now, 40)}`,
    ctx.mode && `режим: ${clip(ctx.mode, 30)}`,
    ctx.stack && `стек человека: ${clip(ctx.stack, 200)}`,
    ctx.drug && `сейчас разговор про: ${clip(ctx.drug, 60)}`,
    ctx.wake && `встаёт в ${clip(ctx.wake, 10)}`,
    ctx.schedule && `расписание: ${clip(ctx.schedule, 300)}`,
  ].filter(Boolean).join('; ');
  const notes = (Array.isArray(ctx.notes) ? ctx.notes : []).slice(-10).map(n => '- ' + clip(n, 140)).join('\n');
  return `СПРАВКА (утверждённые тексты MindLab):\n${refsText(b) || 'нет'}\n\nО человеке: ${ctxLine || 'нет данных'}\n\nДанные человека:\n${clip(ctx.me, 1800) || 'нет'}\n\nПлатон помнит:\n${notes || 'пока ничего'}\n\nВопрос: ${clip(b.q, 600)}`;
}

function history(b) {
  return (Array.isArray(b.history) ? b.history : []).slice(-6)
    .map(m => ({ role: m.role === 'assistant' ? 'assistant' : 'user', text: clip(m.text, 600) }))
    .filter(m => m.text);
}

async function askYandex(token, b, extra) {
  const messages = [{ role: 'system', text: SYSTEM }, ...history(b), { role: 'user', text: buildUser(b) }, ...(extra || [])];
  const r = await fetch('https://llm.api.cloud.yandex.net/foundationModels/v1/completion', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'x-folder-id': FOLDER, 'Content-Type': 'application/json' },
    body: JSON.stringify({ modelUri: `gpt://${FOLDER}/${YA_MODEL}`, completionOptions: { stream: false, temperature: 0.3, maxTokens: '900' }, messages }),
  });
  const d = await r.json();
  if (!r.ok) throw new Error('yandex ' + r.status + ' ' + JSON.stringify(d).slice(0, 300));
  return d.result.alternatives[0].message.text;
}

async function askDeepSeek(b, extra) {
  if (!process.env.DEEPSEEK_KEY) throw new Error('deepseek no key');
  const messages = [{ role: 'system', content: SYSTEM },
    ...history(b).map(m => ({ role: m.role, content: m.text })), { role: 'user', content: buildUser(b) },
    ...(extra || []).map(m => ({ role: m.role, content: m.text }))];
  const body = { model: DS_MODEL, messages, max_tokens: DS_THINK === 'off' ? 900 : 4000 };
  if (DS_THINK === 'off') { body.thinking = { type: 'disabled' }; body.temperature = 0.3; }
  else { body.thinking = { type: 'enabled' }; body.reasoning_effort = DS_THINK; }
  const r = await fetch('https://api.deepseek.com/chat/completions', {
    method: 'POST',
    headers: { Authorization: `Bearer ${process.env.DEEPSEEK_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(DS_TIMEOUT),
  });
  const d = await r.json();
  if (!r.ok) throw new Error('deepseek ' + r.status + ' ' + JSON.stringify(d).slice(0, 300));
  const u = d.usage || {};
  console.log('deepseek usage', JSON.stringify({ in: u.prompt_tokens, hit: u.prompt_cache_hit_tokens, out: u.completion_tokens }));
  return d.choices[0].message.content;
}

async function ask(token, b, extra, prefer) {
  if ((prefer || PROVIDER) === 'deepseek') {
    try { return { text: await askDeepSeek(b, extra), via: 'deepseek' }; }
    catch (e) { console.error('deepseek failed, fallback yandex:', String(e).slice(0, 400)); }
  }
  return { text: await askYandex(token, b, extra), via: 'yandex' };
}

// ——— проверка ответа ———
const L = '[^а-яёa-z]';
const ANTI = [
  new RegExp(`(^|${L})не\\s+[^.!?\\n]{1,70}?,\\s*(а|а\\s+в\\s+том)\\s`, 'i'),
  new RegExp(`(^|${L})это\\s+не\\s+[^.!?\\n]{1,60}?[,:—-]\\s*это\\s`, 'i'),
  new RegExp(`(^|${L})дело\\s+не\\s+в\\s`, 'i'),
  new RegExp(`(^|${L})не\\s+просто\\s+[^.!?\\n]{1,60}?,\\s*а\\s`, 'i'),
  new RegExp(`(^|${L})не\\s+только\\s+[^.!?\\n]{1,60}?,\\s*но\\s+и\\s`, 'i'),
  new RegExp(`(^|${L})это\\s+не\\s+(плацебо|магия|волшебн|таблетк|миф)`, 'i'),
];
function problems(text, b) {
  const out = [];
  if (ANTI.some(re => re.test(text))) out.push('В ответе есть противопоставление вида «не X, а Y» / «это не X». Перепиши эти места прямыми утверждениями, без противопоставлений.');
  const pool = (SYSTEM + ' ' + refsText(b) + ' ' + String(b.q || '')).replace(/\s+/g, ' ');
  const mg = [...text.matchAll(/(\d+[\d.,]*)\s*(мг|mg|мкг|г\s)/gi)].map(m => m[1]).filter(n => !pool.includes(n));
  if (mg.length) out.push(`Ты назвал дозировку (${mg.join(', ')}), которой нет в справке. Убери миллиграммы, говори капсулами по схеме или отправь к админу.`);
  return out;
}

function finish(raw) {
  let text = String(raw || '').trim();
  const admin = /^\s*\[ADMIN\]/.test(text) || /\[ADMIN\]/.test(text.slice(0, 40));
  const notes = [...text.matchAll(/\[NOTE:\s*([^\]]{3,160})\]/gi)].map(m => m[1].trim()).slice(0, 1);
  const goM = admin ? null : text.match(/\[GO:\s*(games|react|day|diary)\s*\]/i);
  text = text.replace(/\[ADMIN\]\s*/g, '').replace(/\[NOTE:[^\]]*\]/gi, '').replace(/\[GO:[^\]]*\]/gi, '')
    .replace(/[*#_`]/g, '').replace(/\s—\s(?=это\s)/g, ' ').replace(/\s—\s/g, ': ').replace(/\n{3,}/g, '\n\n').trim();
  return { text, admin, notes, go: goM ? goM[1].toLowerCase() : null };
}

module.exports.handler = async (event, context) => {
  if (event.httpMethod === 'OPTIONS') return { statusCode: 204, headers: CORS, body: '' };
  if (event.httpMethod !== 'POST') return json(405, { error: 'method' });

  let b;
  try {
    const raw = event.isBase64Encoded ? Buffer.from(event.body, 'base64').toString('utf8') : event.body;
    b = JSON.parse(raw || '{}');
  } catch { return json(400, { error: 'bad_json' }); }

  const device = String(b.device || '');
  if (!/^[A-Za-z0-9-]{8,64}$/.test(device)) return json(400, { error: 'device' });
  if (!String(b.q || '').trim()) return json(400, { error: 'empty' });

  const token = context.token && context.token.access_token;
  if (!token) return json(500, { error: 'no_service_account' });

  const day = mskDay();
  try {
    const total = await counter(token, `counts/${day}/_total`, false);
    if (total >= DAY_LIMIT) return json(429, { error: 'day_limit', left: 0 });
    const mine = await counter(token, `counts/${day}/${device}`, false);
    if (mine >= USER_LIMIT) return json(429, { error: 'user_limit', left: 0 });

    let { text, via } = await ask(token, b);
    text = String(text || '').trim();
    if (/не могу обсуждать эту тему|поговорим о ч[её]м-нибудь ещё|не могу ответить на (этот|такой) вопрос/i.test(text)) {
      if (via === 'yandex') return json(200, { answer: null, refused: true, left: Math.max(0, USER_LIMIT - mine), via });
    }
    // проверка и одна перегенерация
    const pr = problems(text, b);
    let fixed = false;
    if (pr.length) {
      try {
        const again = await ask(token, b, [{ role: 'assistant', text }, { role: 'user', text: 'Перепиши свой ответ полностью, сохранив смысл и метки. ' + pr.join(' ') }], via);
        const t2 = String(again.text || '').trim();
        if (t2 && problems(t2, b).length < pr.length) { text = t2; via = again.via; fixed = true; }
      } catch (e) { console.error('regen failed', String(e).slice(0, 200)); }
      console.log('check', JSON.stringify({ found: pr.length, fixed }));
    }
    const f = finish(text);
    if (f.admin && /алкогол|выпива|пить будем|будем пить|свадьб|вечеринк|праздник|корпоратив|пиво|вино/i.test(String(b.q)) && !/плохо|тошн|сердц|болит|лекарств|антидепрес|беремен|давлен/i.test(String(b.q))) f.admin = false;
    f.text = f.text.replace(/[:,]\s*$/, '.');

    const used = await counter(token, `counts/${day}/${device}`, true);
    await counter(token, `counts/${day}/_total`, true);
    return json(200, { answer: f.text, admin: f.admin, notes: f.notes, go: f.go, left: Math.max(0, USER_LIMIT - used), via });
  } catch (e) {
    console.error(e);
    return json(502, { error: 'model' });
  }
};
