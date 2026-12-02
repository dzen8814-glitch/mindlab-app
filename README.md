# MindLab — Telegram Mini App

Веб-версия приложения MindLab для запуска внутри Telegram (бот @mindlab_store_bot).
Хостинг: GitHub Pages, ветка `main`, корень репозитория.

- `index.html`, `app.js`, `img/`, `fonts/`, `snd/`, `vid/` — сборка приложения (версия 0.11.2, из `MindLab-app-source.zip`, папка `app/www`).
- `lab/` — локальная модель Лаборанта (грузится только при открытии Лаборанта).
- `tg.js` — слой Telegram: готовность и оформление, синхронизация `ml-*` с CloudStorage, ссылки t.me через openTelegramLink, системная кнопка «Назад».

Обновление: пересобрать `app/www` (build.mjs), скопировать сюда, сохранить строки подключения Telegram SDK и `tg.js` в `index.html`, поднять `ML_BUILD` и `?v=` у `tg.js`.
