# MindLab — Telegram Mini App

Веб-версия приложения MindLab для запуска внутри Telegram (бот @mindlab_store_bot).
Хостинг: GitHub Pages, ветка `main`, корень репозитория.

- `index.html`, `app.js`, `img/`, `fonts/`, `snd/`, `vid/` — сборка приложения (версия 0.11.2, из `MindLab-app-source.zip`, папка `app/www`; с 3.12.2026 блок Платона `N.laborant` в `app.js` заменён сборкой из `laborant_logic.js` 0.12.0 + правки: ИИ на трудных вопросах, «зачем практики», ключевые фразы).
- `lab/` — локальная модель Лаборанта (грузится только при открытии Лаборанта).
- `tg.js` — слой Telegram: готовность и оформление, синхронизация `ml-*` с CloudStorage, ссылки t.me через openTelegramLink, системная кнопка «Назад».

Обновление: пересобрать `app/www` (build.mjs), скопировать сюда, сохранить строки подключения Telegram SDK и `tg.js` в `index.html`, поднять `ML_BUILD` и `?v=` у `tg.js`.

## Статистика (Яндекс Метрика)
- `metrika.js` — анонимная статистика Mini App. Берёт события `stats.js` из `app.js` (через `MLStats.log`) и сам отслеживает действия через `localStorage` (в вебе `stats.js` этого не делает). Счётчик «MindLab Mini App» на аккаунте SvyatDzen, номер в `COUNTER` (114839246).
- Метрика загружается только после «Помочь» в окне согласия (`ml-stats = yes`), до этого события копятся в памяти (до 80). Вебвизор, карта кликов и Telegram ID не используются.
- Экраны — просмотры страниц `#<экран>` и `#<экран>/шаг-N`; действия — цели (`mode_chosen`, `concept_done`, `tools_done`, `onb_done`, `diary_day`, `react_done`, `game_played`, `dose_marked`, `day_step`, `platon_q`, `cart_add`, `tg_link`, `med_start`, `med_stop`, `med_done`, `stats_on`, `stats_off`).
- Источник: `t.me/mindlab_store_bot?startapp=<метка>` → `utm_campaign=<метка>` у первого экрана.
- Вопросы Платону после согласия уходят на `POST /api/q` сервера (таблица `q` в D1, без user_id, удаляются через 90 дней): все, что человек написал сам (`mlq-asked`, kind `ask`, в `ans` — как ответил: `ai`, `miss` или `t:<тема базы>`), и «не то» на ответ (`ml-lab-miss`, kind `wrong`). Нажатия на готовые вопросы-кнопки не уходят.
- Запись `mlq-asked` делает `lbQLog` в блоке Платона в `app.js` (с tg-0.14.1-25). При пересборке Платона из `laborant_logic.js` этот вызов надо перенести в исходник, иначе статистика вопросов перестанет пополняться.
