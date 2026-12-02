# MindLab — сервер напоминаний

Cloudflare Worker `mindlab-bot`:
- `POST /api/reminders` — Mini App присылает расписание (подпись Telegram initData проверяется токеном бота);
- cron раз в минуту — бот @mindlab_store_bot присылает напоминания с кнопкой «Открыть MindLab»;
- `GET /health` — проверка: есть ли токен и база.

База: D1 `mindlab`, таблица `rem` создаётся сама. Токен бота — секрет `BOT_TOKEN` в панели Cloudflare, в репозиторий не попадает.
