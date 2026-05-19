# Language Exchange Platform

Три Node.js микросервиса для платформы языкового обмена. Хранилище — Azure SQL,
обмен событиями между сервисами — Azure Service Bus.

## Сервисы

| Сервис             | Порт | Назначение                                              |
|--------------------|------|---------------------------------------------------------|
| `user-service`     | 3001 | CRUD пользователей                                      |
| `match-service`    | 3002 | Матчи и расписания; публикует события в Service Bus     |
| `feedback-service` | 3003 | Слушает очередь Service Bus и сохраняет feedback        |

## Запуск

Перед запуском в каждом сервисе нужен файл `.env` — скопировать из `.env.example`
и заполнить реальными значениями.

### Вариант 1 — Docker Compose (рекомендуется)

Поднимает все три сервиса одновременно одной командой:

```bash
docker compose up --build      # собрать и запустить
docker compose down            # остановить
```

`docker-compose.yml` пробрасывает порты `3001/3002/3003`, читает секреты из `.env`
каждого сервиса и настраивает сеть, в которой сервисы видят друг друга по имени.

### Вариант 2 — локально

```bash
# для каждого сервиса:
cd <service>
npm install
npm start
```

Каждый сервис при старте сам создаёт свою схему/таблицы и заполняет seed-данными.

## Проверка

```bash
curl http://localhost:3001/healthcheck
curl http://localhost:3002/healthcheck
curl http://localhost:3003/healthcheck
```

## API

### user-service
- `GET  /api/users` — список (фильтры `?native=&learning=`)
- `GET  /api/users/:userId`
- `POST /api/users`

### match-service
- `POST  /api/matches`
- `GET   /api/matches/:matchId`
- `PATCH /api/matches/:matchId/status` — при `completed`/`cancelled` публикует событие в Service Bus
- `POST  /api/matches/:matchId/schedule`
- `GET   /api/matches/:matchId/schedule`

### feedback-service
- `GET /api/feedback/byMatch/:matchId`
- `GET /api/feedback/byUser/:userId`

Поток событий: `PATCH match status=completed` → Service Bus → listener feedback-service → запись feedback.

## Тесты, линт, CI

В каждом сервисе:

```bash
npm run lint   # статическая валидация кода (ESLint)
npm test       # юнит-тесты (Jest) — с моками БД и Service Bus, без сети
```

CI: `azure-pipelines.yml` в каждом сервисе выполняет `npm ci` → `lint` → `test`
в Azure DevOps.

## Примечания

- **Docker.** Образы на базе `node:20-alpine`, в образ ставятся только production-зависимости.
  Тесты, `.env` и `node_modules` исключены через `.dockerignore`.
- **Логирование.** winston (`src/logger.js`): уровни, таймстампы, имя сервиса.
  Middleware логирует каждый HTTP-запрос — для упрощения отладки.
- **Таблица feedback.** Сервис пишет в `feedback_service.match_feedback`, а не в
  `feedback_service.feedback`: в общей БД имя `feedback_service.feedback` уже занято
  таблицей другого приложения с несовместимой схемой.
- **Подключение к БД.** В `db.js` заданы `connectionTimeout: 30000` и до 5 ретраев —
  чтобы пережить «холодный старт» Azure SQL (serverless).
- `.env` содержит реальные секреты и исключён из git через `.gitignore`.
