# <p align="center">Listify</p>

<p align="center">
  <strong>Ваша личная медиаколлекция — всегда под рукой и полностью ваша.</strong>
</p>

<p align="center">
  <img src="public/listify-preview.png" alt="Превью Listify">
</p>

<p align="center">
  <a href="README.md"><img src="https://flagcdn.com/w20/us.png" width="20"> English</a> | <strong><img src="https://flagcdn.com/w20/ru.png" width="20"> Русский</strong>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Version-1.10.1-blue?style=for-the-badge" alt="Версия">
  <img src="https://img.shields.io/badge/License-AGPL--3.0-green?style=for-the-badge" alt="Лицензия">
  <img src="https://img.shields.io/badge/Node.js-%3E%3D20.0.0-6da55f?style=for-the-badge&logo=node.js" alt="Версия Node">
  <img src="https://img.shields.io/badge/Vue-3.2.47-4fc08d?style=for-the-badge&logo=vue.js" alt="Версия Vue">
  <img src="https://img.shields.io/badge/Fastify-5.3.3-000000?style=for-the-badge&logo=fastify" alt="Fastify">
  <img src="https://img.shields.io/badge/PostgreSQL-16-4169e1?style=for-the-badge&logo=postgresql" alt="PostgreSQL">
  <img src="https://img.shields.io/badge/Drizzle--ORM-0.43.1-c5f74f?style=for-the-badge&logo=drizzle" alt="Drizzle ORM">
</p>

## Содержание

- [Обзор проекта](#обзор-проекта)
- [Возможности](#возможности)
- [Технологический стек](#технологический-стек)
- [Структура проекта](#структура-проекта)
- [Начало работы](#начало-работы)
  - [Требования](#требования)
  - [Установка](#установка)
  - [Быстрый старт](#быстрый-старт)
- [Использование](#использование)
- [Конфигурация](#конфигурация)
  - [Переменные окружения](#переменные-окружения)
- [Как это работает](#как-это-работает)
- [Справочник API](#справочник-api)
- [AI-агенты / MCP](#ai-агенты--mcp)
  - [Подключение агента](#подключение-агента)
  - [Инструменты и scopes](#инструменты-и-scopes)
  - [Безопасность и отзыв](#безопасность-и-отзыв)
- [Развёртывание](#развёртывание)
- [Разработка](#разработка)
  - [Запуск тестов](#запуск-тестов)
- [Участие в разработке](#участие-в-разработке)
- [Лицензия](#лицензия)

## Обзор проекта

**Listify** — медиа-трекер для самостоятельного хостинга, в котором можно вести игры, сериалы, фильмы, аниме, мангу, книги и музыку. Проект хранит всю коллекцию в одном приватном месте без рекламы, социальных лент и сторонних трекеров. Это преемник [Nightlist](https://github.com/nightrunner91/nightlist), построенный на Vue 3, Fastify и PostgreSQL.

## Возможности

- **Семь категорий медиа** — игры, сериалы, фильмы, аниме, манга, книги и музыка со статусами, оценками, избранным, заметками и прогрессом.
- **Пользовательские списки** — отдельные коллекции для всего, что не вписывается в стандартные категории.
- **Публичные профили и открытые коллекции** — опциональные страницы только для чтения с настройкой видимости каждой категории и списка.
- **Перенос коллекции** — разовый импорт из 12 внешних сервисов, а также нативный импорт и экспорт JSON/CSV.
- **Поиск метаданных** — автодополнение через RAWG, TMDB, Jikan и iTunes Search API.
- **Приватность и аккаунты** — вход по email и паролю (пароли до 128 символов, SHA-256 перед bcrypt), опциональный вход через Google, опциональная собственная капча ALTCHA при регистрации, лимиты входа по IP и аккаунту, история входов за 90 дней (IP и устройство) в настройках, без рекламы и трекеров.
- **AI-агенты через MCP** — подключение Claude, Cursor, VS Code, OpenCode и других MCP-клиентов по Streamable HTTP с OAuth 2.1 для чтения коллекции и управления записями.
- **Интерфейс** — восемь языков (EN, DE, ES, FR, PL, RO, RU, UK), светлая, тёмная или системная тема и настройка отключения анимаций, синхронизированные с аккаунтом.
- **Открытый исходный код** — лицензия AGPL-3.0, развёртывание через Docker или обычный Node.js.

## Технологический стек

| Компонент | Технология | Описание |
| :--- | :--- | :--- |
| **Frontend** | [Vue 3](https://vuejs.org/) | Composition API, Vue Router и Pinia |
| **Сборка** | [Vite](https://vitejs.dev/) | Клиентский бандл и пререндер лендинга |
| **Backend** | [Fastify](https://fastify.dev/) | REST API, JWT-авторизация и документация OpenAPI |
| **База данных** | [PostgreSQL](https://www.postgresql.org/) | Реляционное хранилище через [Drizzle ORM](https://orm.drizzle.team/) |
| **UI** | [Naive UI](https://www.naiveui.com/) | Библиотека компонентов и темы |
| **AI-агенты** | [MCP](https://modelcontextprotocol.io/) | Удалённый сервер Streamable HTTP с OAuth 2.1 на `@modelcontextprotocol/server` |
| **Среда выполнения** | Node.js >= 20 | Backend, сборочные скрипты и статический сервер |

## Структура проекта

```text
listify/
├── api/                      # Fastify backend
│   ├── drizzle/              # SQL-миграции
│   ├── scripts/              # Обёртка миграций и сид демо-аккаунтов
│   └── src/
│       ├── config/           # Конфигурация окружения и OAuth/MCP
│       ├── db/               # Клиент БД, схема и скрипт миграций
│       ├── mcp/              # MCP-эндпоинт, авторизация и инструменты
│       ├── middleware/       # Авторизация и хуки запросов
│       ├── plugins/          # Плагины Fastify (i18n, публичный CORS)
│       ├── routes/           # REST- и OAuth-эндпоинты
│       └── services/         # Бизнес-логика, OAuth, внешний поиск и импорт
├── cabinet/                  # HTML-точка входа приложения (/cabinet/)
├── public/                   # Статические ресурсы лендинга
├── scripts/                  # Пререндер, оптимизация CSS и проверки
├── src/                      # Vue 3 frontend
│   ├── api/                  # API-клиент
│   ├── components/           # Общие UI-компоненты
│   ├── features/             # Модули функций (auth, records, settings, public, agent, oauth)
│   ├── i18n/                 # Каталоги восьми локалей
│   ├── landing/              # Пререндеренный лендинг
│   ├── router/               # Маршруты Vue Router
│   ├── stores/               # Pinia-сторы
│   └── views/                # Компоненты страниц
├── index.html                # Точка входа лендинга
├── server.mjs                # Production-сервер статики для dist/
├── site.config.mjs           # Публичный адрес сайта для сборки
└── package.json              # Корневые скрипты и зависимости
```

## Начало работы

### Требования

- **Node.js** >= 20.0.0
- **npm** >= 9.0.0
- **PostgreSQL** 16 (локально, в Docker или на хостинге)
- **Docker** с плагином Compose для рекомендуемого быстрого старта

### Установка

```bash
git clone https://github.com/nightrunner91/listify.git
cd listify
npm install
cd api && npm install && cd ..
cp api/.env.example api/.env
```

Перед первым запуском отредактируйте `api/.env`. Как минимум укажите `PORT`, `DATABASE_URL`, оба JWT-секрета и `COOKIE_SECRET`; полный список и команды генерации — в разделе [Конфигурация](#конфигурация).

### Быстрый старт

**Docker Compose (рекомендуется).** Сначала отредактируйте `api/.env` и укажите `PORT=3001`, чтобы API слушал опубликованный порт хоста. Compose сам переопределяет `DATABASE_URL` для подключения к контейнеру PostgreSQL, запускает базу, применяет миграции и поднимает оба dev-сервера с горячей перезагрузкой.

```bash
docker compose up --build
```

| Сервис | Адрес |
| :--- | :--- |
| Frontend | http://localhost:5173 |
| API | http://localhost:3001 |
| Swagger UI | http://localhost:3001/api/docs |
| PostgreSQL | `localhost:5433` |

Полезные команды:

```bash
docker compose up -d --build   # запустить в фоне
docker compose logs -f         # смотреть логи
docker compose down            # остановить (данные БД сохраняются)
docker compose down -v         # остановить и удалить том с базой
```

> [!NOTE]
> После изменения `package.json` в корне или в `api/` пересоберите образы: `docker compose up -d --build`.

**Ручная установка.** Создайте пустую базу PostgreSQL и укажите в `api/.env`:

```env
PORT=3001
DATABASE_URL=postgresql://listify:listify_secret@localhost:5432/listify
```

Сгенерируйте секреты, как описано в разделе [Переменные окружения](#переменные-окружения), один раз примените существующие миграции и запустите оба сервера в отдельных терминалах:

```bash
# Терминал 1 — API (сначала миграции)
cd api
npm run db:migrate
npm run dev

# Терминал 2 — frontend
npm run dev
```

Dev-сервер фронтенда ожидает API на `http://localhost:3001`. Лендинг доступен на `/`, приложение — на `/cabinet/`.

## Использование

Создайте аккаунт на `/cabinet/#/register` или войдите через Google, если он настроен. После входа добавляйте записи в любую из семи категорий из кабинета, ставьте оценки и статусы, объединяйте остальное в пользовательские списки. Внешний вид в `/cabinet/#/settings/appearance` управляет темой, языком и отключением анимаций.

**История входов и приватность.** Успешные входы по паролю и через Google записываются со временем, IP-адресом клиента (берётся из `request.ip` с учётом прокси), источником и усечённым заголовком User-Agent. Сервер хранит эти события 90 дней и автоматически удаляет более старые; последние 20 записей видит только владелец аккаунта в разделе `Settings → Privacy → Login history`. IP-адреса и сведения об устройстве — персональные данные, которые используются только для этого просмотра безопасности аккаунта и не показываются на публичных страницах и не передаются третьим сторонам. Попытки входа ограничены по IP (20 за 15 минут) и по аккаунту (5 неудачных попыток блокируют аккаунт на 15 минут, поэтому общий NAT-адрес не блокирует чужие аккаунты).

**Импорт из других сервисов.** Откройте `Settings → Import → From other services` и выберите один из 12 источников: IMDb, Letterboxd и MyShows (фильмы и сериалы); Steam, HowLongToBeat и MyVideoGameList (игры); MyAnimeList и Shikimori (аниме и манга); Goodreads и The StoryGraph (книги); Spotify и Apple Music (музыка). Загрузите экспорт сервиса или укажите публичный профиль, проверьте предпросмотр и подтвердите. Существующие записи сохраняются, совпадения по нормализованному названию пропускаются, файлы разбираются в памяти (лимит 10 МБ). Внешние ID и токены не сохраняются.

**Публичные страницы.** Профиль остаётся приватным, пока вы его не откроете. Для публичного профиля можно выбрать видимые категории и пользовательские списки; открытые профили доступны по чистым ссылкам `/u/<handle>` и показываются в каталоге `/collections`. Эти страницы отдаются с серверными title, description, Open Graph/Twitter и JSON-LD, а публичные профили добавляются в `sitemap.xml`. Нативный экспорт и импорт всей коллекции Listify доступен в JSON или CSV в разделах `Settings → Export` и `Settings → Import`.

## Конфигурация

Все настройки backend находятся в `api/.env`; frontend использует `VITE_API_URL` только во время сборки. Скопируйте пример и заполните значения:

```bash
cp api/.env.example api/.env
node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"  # JWT-секреты
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"  # секрет cookie / altcha
```

### Переменные окружения

| Переменная | Обязательна | Описание |
| :--- | :--- | :--- |
| `NODE_ENV` | да | `development` или `production`. В production включаются secure-cookie и по умолчанию отключается Swagger. |
| `PORT` | да | Порт API. Для локальной разработки и Docker Compose используйте `3001`. |
| `DATABASE_URL` | да | Строка подключения PostgreSQL. Внутри Compose переопределяется на `…@db:5432/listify`. |
| `JWT_ACCESS_SECRET` | да | Случайный hex-секрет из 64 байт для access-токенов. |
| `JWT_REFRESH_SECRET` | да | Случайный hex-секрет из 64 байт для refresh-токенов. |
| `JWT_ACCESS_EXPIRES_IN` | нет | Время жизни access-токена, по умолчанию `15m`. |
| `JWT_REFRESH_EXPIRES_IN` | нет | Время жизни refresh-токена и refresh-cookie, по умолчанию `30d`. |
| `COOKIE_SECRET` | да | Случайный hex-секрет из 32 байт для подписи cookie. |
| `FRONTEND_ORIGINS` | production | Разрешённые origin фронтенда через запятую для CORS. |
| `FRONTEND_URL` | нет | Публичный origin кабинета для редиректа после входа через Google и для перехода на экран согласия OAuth. |
| `API_PUBLIC_URL` | production | Публичный HTTPS-origin API. Обязателен в production; MCP-эндпоинт — `${API_PUBLIC_URL}/mcp`, issuer OAuth — `${API_PUBLIC_URL}`. В dev по умолчанию `http://localhost:3001`. |
| `MCP_ALLOWED_ORIGINS` | нет | Разрешённые браузерные origin для `/mcp` и публичных OAuth-эндпоинтов через запятую или `*` (по умолчанию) для любых origin. Запросы без заголовка `Origin` разрешены всегда. |
| `RAWG_API_KEY` | нет | Поиск игр через RAWG. Без ключа автодополнение игр возвращает пустой список. |
| `TMDB_API_KEY` | нет | Поиск фильмов и сериалов через TMDB. |
| `STEAM_API_KEY` | нет | Включает импорт библиотеки Steam. Профиль и Game details в Steam должны быть публичными. |
| `ALTCHA_HMAC_SECRET` | нет | Случайный hex-секрет из 32 байт. Включает собственную капчу ALTCHA при регистрации; пустое значение отключает её. |
| `GOOGLE_CLIENT_ID` | нет | Client ID Google OAuth. Вместе с секретом включает вход через Google. |
| `GOOGLE_CLIENT_SECRET` | нет | Client secret Google OAuth. |
| `GOOGLE_OAUTH_REDIRECT_URI` | нет | Callback OAuth, например `http://localhost:3001/api/auth/google/callback` или `https://<api-host>/api/auth/google/callback`. |
| `SWAGGER_ENABLED` | нет | `true` или `false`; по умолчанию включено вне production. |

> [!NOTE]
> `GOOGLE_BOOKS_API_KEY` есть в `api/.env.example`, но текущий код её не использует: поиск книг работает через iTunes Search API. Jikan (аниме и манга) и iTunes (книги и музыка) не требуют API-ключей.

Браузер всегда обращается к `/api` на origin кабинета. Переменная сборки фронтенда `VITE_API_URL` задаёт upstream-origin API (например, `https://api.example.com`), куда `server.mjs` проксирует `/api`: так httpOnly refresh-cookie остаётся first-party. Во время запуска origin можно переопределить через `API_URL`. Если `dist/` обслуживает статический хостинг, настройте там такой же rewrite `/api`; прямые cross-site запросы к API с cookie современные браузеры блокируют. Публичный адрес сайта для canonical-ссылок, Open Graph, `robots.txt` и `sitemap.xml` задаётся в `site.config.mjs`.

## Как это работает

Фронтенд — это одностраничное приложение на Vue 3, собираемое Vite; лендинг пререндерится для каждой локали на этапе сборки, кабинет использует hash-маршрутизацию под `/cabinet/`, а публичные профили и каталог (`/u/<handle>`, `/collections`) работают по чистым URL с серверными метаданными. Fastify API хранит пользователей, записи, пользовательские списки, активности и настройки внешнего вида в PostgreSQL через Drizzle ORM. Авторизация использует короткоживущие JWT access-токены и httpOnly refresh-cookie с ротацией при обновлении.

Внешний поиск метаданных проксируется через API: RAWG для игр, TMDB для фильмов и сериалов, Jikan для аниме и манги, iTunes Search API для книг и музыки. Внешний импорт работает по схеме «предпросмотр, затем подтверждение»: сервер разбирает файл или читает публичный профиль в памяти, возвращает нормализованные записи с отметками дубликатов и вставляет данные в транзакции только после подтверждения.

Тот же процесс Fastify обслуживает удалённый MCP-эндпоинт `/mcp`; OAuth-клиенты, grant, коды авторизации и хеши access- и refresh-токенов хранятся в PostgreSQL через Drizzle ORM.

## Справочник API

Интерактивная документация OpenAPI доступна, когда `NODE_ENV` не равен `production` или задано `SWAGGER_ENABLED=true`:

| Адрес | Описание |
| :--- | :--- |
| `/api/docs` | Swagger UI |
| `/api/docs/json` | Исходный документ OpenAPI 3 |

Чтобы вызывать защищённые эндпоинты, войдите через `POST /api/auth/login` (или зарегистрируйтесь), скопируйте `accessToken` из ответа, нажмите **Authorize** в Swagger UI и вставьте токен. Защищённые маршруты ожидают `Authorization: Bearer <token>`. Эндпоинт обновления `POST /api/auth/refresh` читает httpOnly refresh-cookie и ротирует её; refresh-токен никогда не возвращается в теле ответа.

## AI-агенты / MCP

Listify предоставляет удалённый сервер [Model Context Protocol](https://modelcontextprotocol.io/) (MCP) по Streamable HTTP на `https://<api-host>/mcp`. Агенты вроде Claude, Cursor, VS Code, Codex, OpenCode, Gemini CLI и ChatGPT могут читать вашу коллекцию и управлять ею после подтверждения доступа через OAuth 2.1. API одновременно служит MCP resource server и OAuth-сервером авторизации; отдельный сервис или статический API-токен не нужны.

### Подключение агента

1. Войдите в кабинет и откройте **Настройки → MCP** (`/cabinet/#/settings/mcp`). Страница показывает URL MCP-эндпоинта (`http://localhost:3001/mcp` в локальной разработке или `https://<api-host>/mcp` в production) и готовые инструкции для каждого поддерживаемого клиента.
2. Добавьте удалённый MCP-сервер с именем `listify` и транспортом Streamable HTTP. Для клиентов, принимающих общий JSON-конфиг:

```json
{
  "mcpServers": {
    "listify": {
      "type": "http",
      "url": "https://<api-host>/mcp"
    }
  }
}
```

3. Войдите и подтвердите согласие в браузере. Клиент сам обнаружит OAuth-сервер через `/.well-known/oauth-protected-resource` и `/.well-known/oauth-authorization-server`, перенаправит в Listify и попросит одобрить запрошенные scopes. Если вы не вошли, после входа Listify вернёт на экран согласия.
4. Вернитесь в **Настройки → MCP**, чтобы посмотреть подключённых агентов, их права и последнюю активность или отозвать доступ.

> [!NOTE]
> Для пользовательских MCP-коннекторов ChatGPT нужен публичный HTTPS-эндпоинт и пространство Business, Enterprise или Edu. В production `API_PUBLIC_URL` должен быть публичным HTTPS-origin API; адрес проверяется при старте.

### Инструменты и scopes

| Scope | Доступ |
| :--- | :--- |
| `read` | Чтение записей, статистики коллекции и внешнего поиска. |
| `write` | Создание, изменение и удаление записей. Всегда используется вместе с `read`. |

Новые подключения запрашивают оба scope — `read` и `write`, и экран согласия показывает оба. Токен только с `read` выдаётся, лишь если клиент явно запрашивает `scope=read`; запрос `write` без `read` отклоняется.

| Инструмент | Scope | Описание |
| :--- | :--- | :--- |
| `list_records` | `read` | Список записей с опциональной фильтрацией по категории (по умолчанию 50, максимум 200). |
| `get_record` | `read` | Получить одну запись по UUID. |
| `search_records` | `read` | Поиск по названию без учёта регистра, опционально в одной категории (до 50 совпадений). |
| `get_collection_stats` | `read` | Общее число записей и по каждой категории: количество, средняя оценка и число избранных. |
| `search_external` | `read` | Поиск тайтла в категории через RAWG, TMDB, Jikan или iTunes. |
| `create_record` | `write` | Создать запись с категорией, названием, статусом (`label`) и опциональными оценкой, избранным, сезоном и эпизодом. |
| `update_record` | `write` | Изменить поля существующей записи по UUID; нужно указать хотя бы одно поле. |
| `delete_record` | `write` | Безвозвратно удалить запись по точному UUID и вернуть удалённую запись. |

MCP-инструменты работают только с записями, статистикой коллекции и внешним поиском метаданных. Пользовательские списки, активности, настройки аккаунта и импорт/экспорт через MCP недоступны.

### Безопасность и отзыв

OAuth 2.1 использует публичных клиентов с PKCE S256 и непрозрачные токены, которые хранятся как SHA-256-хеши. Access-токен живёт 1 час, refresh-токен — 30 дней, код авторизации — 5 минут. Refresh-токены ротируются при каждом использовании; повторное использование старого токена отзывает весь grant. Клиенты регистрируются через Client ID Metadata Documents (CIMD) или динамическую регистрацию клиентов (RFC 7591).

- **Согласие:** каждое подключение открывает экран согласия Listify с именем клиента, запрошенными scopes и хостом редиректа. При отказе клиент получает `access_denied`.
- **Отзыв:** **Настройки → MCP → Подключённые агенты → Отозвать** отзывает grant и все связанные access- и refresh-токены сразу. Повторное подключение с изменённым набором scopes также инвалидирует токены, выданные под прежние права.
- **Браузерные origin:** `/mcp` и публичные OAuth-эндпоинты используют CORS без cookie и принимают только `Authorization: Bearer`. `MCP_ALLOWED_ORIGINS` ограничивает браузерные origin, если задан allowlist; запросы без заголовка `Origin` (server-to-server клиенты) разрешены всегда.
- **Discovery и эндпоинты:** `GET /.well-known/oauth-protected-resource`, `GET /.well-known/oauth-protected-resource/mcp` и `GET /.well-known/oauth-authorization-server` публикуют метаданные; `/api/oauth/authorize`, `/api/oauth/token`, `/api/oauth/revoke`, `/api/oauth/register`, `/api/oauth/consent/:requestId` и `/api/oauth/grants` реализуют поток. `GET /api/oauth/grants` и `DELETE /api/oauth/grants/:id` требуют JWT-авторизацию кабинета.

## Развёртывание

В репозитории есть Compose-стек для разработки; в production запускайте API и собранный фронтенд как два Node.js-сервиса (или за одним reverse proxy) с управляемой базой PostgreSQL. Переменные окружения задавайте в панели хостинга — production-процессы читают их из окружения, а не из `api/.env`. Если API работает за reverse proxy, направьте `/mcp`, `/.well-known/*` и `/api/oauth/*` на API на том же origin `API_PUBLIC_URL`.

1. Подготовьте PostgreSQL и задайте для API `DATABASE_URL`, `NODE_ENV=production`, `PORT`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `COOKIE_SECRET`, `FRONTEND_ORIGINS`, `FRONTEND_URL` и HTTPS-адрес `API_PUBLIC_URL`.
2. Установите зависимости API, примените миграции и запустите сервер:

```bash
cd api
npm ci --omit=dev
npm run db:migrate:prod
npm run start:prod
```

3. Укажите публичный origin сайта в `SITE_URL` в `site.config.mjs`, затем соберите и запустите фронтенд. `VITE_API_URL` подставляется во время сборки как upstream для прокси `/api`, поэтому задайте её перед `npm run build`, если API находится на другом origin (или задайте `API_URL` во время запуска):

```bash
npm ci
VITE_API_URL=https://api.example.com npm run build
PORT=8080 npm start
```

`npm start` запускает `server.mjs`, который отдаёт `dist/` с корректными 404, cache-заголовками и gzip и проксирует `/api` на origin API. Вместо него `dist/` может обслуживать статический хостинг, если настроить такой же reverse proxy для `/api`.

4. Если включён вход через Google, добавьте production-callback (`https://<api-host>/api/auth/google/callback`) в OAuth-клиент Google и задайте `GOOGLE_OAUTH_REDIRECT_URI` и `FRONTEND_URL`. В production cookie требуют HTTPS, а `FRONTEND_ORIGINS` должен содержать точный origin фронтенда.
5. Для дополнительных функций метаданных добавьте `RAWG_API_KEY`, `TMDB_API_KEY`, `STEAM_API_KEY` или `ALTCHA_HMAC_SECRET`. Чтобы создать демо-аккаунты в production, запустите скрипт сида из `api/` (см. `api/scripts/seed-demo-users.js`).

## Разработка

```bash
npm run dev          # dev-сервер Vite с горячей перезагрузкой
npm run build        # проверки, сборка клиента, пререндер и оптимизация CSS
npm run analyze      # карта бандла в scratch/bundle-stats.html
npm run lint         # ESLint с автоисправлением
npm run preview      # локальный просмотр production-сборки
```

Разработка backend:

```bash
cd api
npm run dev          # Fastify с --watch
npm run db:generate  # сгенерировать миграцию после правки src/db/schema.js
npm run db:migrate   # применить миграции
npm run db:studio    # Drizzle Studio
```

### Запуск тестов

```bash
cd api && npm test
```

Тесты API используют встроенный тестовый раннер Node.js и требуют наличия файла `api/.env`.

## Участие в разработке

1. Сделайте форк проекта.
2. Создайте ветку функции: `git checkout -b feature/AmazingFeature`.
3. Зафиксируйте изменения: `git commit -m 'Add some AmazingFeature'`.
4. Отправьте ветку: `git push origin feature/AmazingFeature`.
5. Откройте pull request.

## Лицензия

Распространяется под лицензией GNU Affero General Public License v3.0. Подробности — в [LICENSE](LICENSE).

---

<p align="center">
  Сделано с ❤ <a href="https://t.me/nightrunner91">nightrunner91</a>
</p>
