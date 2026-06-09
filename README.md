# Messenger Service

Корпоративный веб-интерфейс и backend для авторизации, подтверждения email, восстановления пароля и работы с агрегатором сообщений. Проект запускается одной Docker Compose-командой и поднимает frontend, auth-service, messenger-service, две базы PostgreSQL и локальную почту Mailpit.

## Состав проекта

- `frontend` — React + Vite + Nginx, интерфейс авторизации и мессенджера.
- `auth-service` — внешний Docker-образ сервиса авторизации с JWT, refresh token, OTP и reset password.
- `messenger-service` — Spring Boot сервис агрегатора сообщений.
- `auth-db` — PostgreSQL база пользователей `auth_service`.
- `aggregator-db` — PostgreSQL база агрегатора `message_aggregator`.
- `mailpit` — локальный SMTP-песочница для кодов подтверждения и восстановления.

## Требования

- Docker Desktop или Docker Engine + Docker Compose.
- Git.
- Свободные порты: `3000`, `8080`, `8081`, `8025`.

## Быстрый запуск

```powershell
cd D:\Work\messenger-sevice-main
Copy-Item .env.example .env
docker compose up -d --build
```

После запуска откройте:

- Frontend: `http://localhost:3000`
- Auth API: `http://localhost:8080/api/v1`
- Messenger API: `http://localhost:8081/api`
- Локальная почта Mailpit: `http://localhost:8025`

## Тестовый сценарий

1. Откройте `http://localhost:3000/register`.
2. Зарегистрируйте пользователя.
3. Войдите через `http://localhost:3000/login`.
4. На странице мессенджера нажмите `Отправить код`.
5. Откройте Mailpit: `http://localhost:8025`.
6. Возьмите 6-значный код из письма и подтвердите email.

В Docker-режиме письма не уходят во внешний Gmail/Yandex. Они попадают в Mailpit.

## Основные команды

Запустить или пересобрать проект:

```powershell
docker compose up -d --build
```

Остановить контейнеры:

```powershell
docker compose down
```

Остановить контейнеры и удалить volumes с данными БД:

```powershell
docker compose down -v
```

Посмотреть статус:

```powershell
docker compose ps
```

Посмотреть все логи:

```powershell
docker compose logs -f
```

Посмотреть логи auth-service:

```powershell
docker compose logs -f auth-service
```

Посмотреть логи messenger-service:

```powershell
docker compose logs -f messenger-service
```

## Работа с пользователями в БД

Посмотреть пользователей:

```powershell
docker exec messenger-auth-db psql -U postgres -d auth_service -c "SELECT id, email, name, role, is_account_verified FROM users;"
```

Удалить пользователя по email:

```powershell
docker exec messenger-auth-db psql -U postgres -d auth_service -c "DELETE FROM users WHERE email = 'user@example.com';"
```

Проверить статус подтверждения:

```powershell
docker exec messenger-auth-db psql -U postgres -d auth_service -c "SELECT email, is_account_verified FROM users WHERE email = 'user@example.com';"
```

## Переменные окружения

Перед запуском создайте `.env` из примера:

```powershell
Copy-Item .env.example .env
```

По умолчанию SMTP настроен на Mailpit:

```env
SPRING_MAIL_HOST=mailpit
SPRING_MAIL_PORT=1025
SPRING_MAIL_USERNAME=mailpit
SPRING_MAIL_PASSWORD=mailpit
SPRING_MAIL_SSL_TRUST=mailpit
SPRING_MAIL_SSL_ENABLE=false
SPRING_MAIL_STARTTLS_ENABLE=false
```

Для реальной отправки писем замените SMTP-настройки в `.env`, например:

```env
SPRING_MAIL_HOST=smtp.yandex.ru
SPRING_MAIL_PORT=587
SPRING_MAIL_USERNAME=your-mail@yandex.ru
SPRING_MAIL_PASSWORD=your-app-password
SPRING_MAIL_SSL_TRUST=smtp.yandex.ru
SPRING_MAIL_SSL_ENABLE=false
SPRING_MAIL_STARTTLS_ENABLE=true
```

`SPRING_MAIL_PASSWORD` должен быть паролем приложения, а не обычным паролем от почты.

## API и авторизация

Frontend обращается к auth-service через Nginx-прокси:

- `POST /api/v1/register`
- `POST /api/v1/login`
- `POST /api/v1/refresh`
- `POST /api/v1/logout`
- `GET /api/v1/profile`
- `POST /api/v1/send-otp`
- `POST /api/v1/verify-otp`
- `POST /api/v1/send-reset-otp`
- `POST /api/v1/reset`

Для защищенных запросов используется `Authorization: Bearer <accessToken>`. Refresh token хранится на frontend и используется для обновления access token.

Важно: frontend считает `/profile` основным источником правды для поля `isAccountVerified`. Это нужно, потому что `/userinfo` в текущей версии backend может вернуть `email_verified: true`, даже если в таблице `users.is_account_verified = false`.

## Messenger API

Messenger-service работает на `http://localhost:8081/api` и проверяет JWT через JWKS auth-service:

```yaml
SPRING_SECURITY_OAUTH2_RESOURCESERVER_JWT_JWK_SET_URI=http://auth-service:8080/api/v1/.well-known/jwks.json
```

Основная логика:

- пользователь авторизуется через auth-service;
- frontend передает access token в messenger-service;
- messenger-service получает публичный ключ из auth-service и проверяет JWT;
- пользователь может подключать платформы и работать с сообщениями.

## Структура frontend

```text
src/main/resources/
├── index.html
├── package.json
├── vite.config.js
├── Dockerfile
├── nginx/
│   └── default.conf.template
└── src/
    ├── api/
    ├── app/
    ├── components/
    ├── features/
    ├── pages/
    └── styles/
```

## Локальная разработка frontend

Если backend уже поднят через Docker, frontend можно запустить отдельно в dev-режиме:

```powershell
cd D:\Work\messenger-sevice-main\src\main\resources
npm install
npm run dev
```

Dev frontend будет доступен на `http://localhost:3000`.

## Локальная сборка frontend

```powershell
cd D:\Work\messenger-sevice-main\src\main\resources
npm run build
```

Собранные файлы появятся в `src/main/resources/dist`.

## Локальная сборка messenger-service

```powershell
cd D:\Work\messenger-sevice-main
.\gradlew.bat clean bootJar -x test
```

Для локального запуска без Docker нужно отдельно поднять PostgreSQL и указать переменные подключения.

## Развертывание на сервере

1. Установите Docker и Docker Compose.
2. Склонируйте репозиторий на сервер.
3. Создайте `.env`:

```bash
cp .env.example .env
```

4. Настройте SMTP и секреты в `.env`.
5. Запустите проект:

```bash
docker compose up -d --build
```

6. Проверьте контейнеры:

```bash
docker compose ps
```

7. Проверьте логи:

```bash
docker compose logs -f
```

На production-сервере обычно ставят reverse proxy перед frontend и API: Nginx, Traefik или Caddy.

## Типовые проблемы

Если сайт не открывается:

```powershell
docker compose ps
docker compose logs -f frontend
```

Если код подтверждения не приходит:

- в Docker откройте `http://localhost:8025`;
- проверьте логи auth-service: `docker compose logs -f auth-service`;
- для внешней почты проверьте SMTP-настройки в `.env`.

Если аккаунт отображается подтвержденным сразу после регистрации:

- проверьте значение в БД:

```powershell
docker exec messenger-auth-db psql -U postgres -d auth_service -c "SELECT email, is_account_verified FROM users;"
```

- frontend должен брать статус из `/profile`, а не из `/userinfo`.

Если порт занят:

```powershell
netstat -ano | findstr :3000
netstat -ano | findstr :8080
netstat -ano | findstr :8081
```

Если нужно полностью пересоздать окружение:

```powershell
docker compose down -v
docker compose up -d --build
```

## Полезные адреса

- `http://localhost:3000/login` — вход.
- `http://localhost:3000/register` — регистрация.
- `http://localhost:3000/forgot-password` — восстановление пароля.
- `http://localhost:3000/messenger` — мессенджер.
- `http://localhost:8025` — локальная почта для OTP.
