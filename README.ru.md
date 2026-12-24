# <p align="center">Listify</p>

<p align="center">
  <strong>Ваша личная коллекция медиа. Всегда доступна, полностью ваша.</strong>
</p>

<p align="center">
  <img src="public/listify-preview.png" alt="Listify Preview">
</p>

<p align="center">
  <a href="README.md"><img src="https://flagcdn.com/w20/us.png" width="20"> English</a> | <strong><img src="https://flagcdn.com/w20/ru.png" width="20"> Русский</strong>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Версия-1.3.3-blue?style=for-the-badge" alt="Версия">
  <img src="https://img.shields.io/badge/Лицензия-AGPL--3.0-green?style=for-the-badge" alt="Лицензия">
  <img src="https://img.shields.io/badge/Node.js-%3E%3D20.0.0-6da55f?style=for-the-badge&logo=node.js" alt="Версия Node">
  <img src="https://img.shields.io/badge/Vue-3.2.47-4fc08d?style=for-the-badge&logo=vue.js" alt="Версия Vue">
  <img src="https://img.shields.io/badge/Fastify-5.3.3-000000?style=for-the-badge&logo=fastify" alt="Fastify">
  <img src="https://img.shields.io/badge/PostgreSQL-16-4169e1?style=for-the-badge&logo=postgresql" alt="PostgreSQL">
  <img src="https://img.shields.io/badge/Drizzle--ORM-0.43.1-c5f74f?style=for-the-badge&logo=drizzle" alt="Drizzle ORM">
</p>

---

## Что это такое?

**Listify** — это стильный, современный трекер медиа, созданный для тех, кто хочет держать свои коллекции в порядке без лишнего социального шума и рекламы. Независимо от того, ведете ли вы учет игр, фильмов, книг или чего-то еще, Listify предоставляет простой и удобный интерфейс для управления вашей личной библиотекой.

Разработанный с нуля как преемник [Nightlist](https://github.com/nightrunner91/nightlist), он использует **Vue 3**, **Fastify** и **PostgreSQL** для обеспечения быстрого, безопасного и легко настраиваемого опыта.

## Основные особенности

- **Создавайте списки и управляйте ими** — организуйте игры, фильмы, сериалы, аниме, мангу, книги и музыку.
- **Делитесь своими коллекциями** — персональные публичные профили для вашей библиотеки.
- **Интуитивно понятный интерфейс** — легкий дизайн на базе Naive UI.
- **Сохранность данных** — полная возможность экспорта и импорта, никакой привязки к платформе.
- **Приватность** — никакой рекламы, трекеров или передачи данных третьим лицам.
- **Высокая производительность** — невероятно быстрый, оптимизированный Vue 3 / Vite и легкий бэкенд на Fastify.
- **Открытый исходный код** — изучайте, создавайте форки или хостите проект самостоятельно.
- **Многоязычная поддержка** — EN, DE, ES, FR, PL, RO, RU, UK.

## Технологический стек

| Компонент | Технология | Описание |
| :--- | :--- | :--- |
| **Frontend** | [Vue 3](https://vuejs.org/) | Composition API и Script Setup |
| **Backend** | [Fastify](https://fastify.dev/) | Высокопроизводительный фреймворк для Node.js |
| **Database** | [PostgreSQL](https://www.postgresql.org/) | Реляционная база данных через [Drizzle ORM](https://orm.drizzle.team/) |
| **Styling** | [Naive UI](https://www.naiveui.com/) | Кураторская библиотека компонентов и дизайн-система |
| **State** | [Pinia](https://pinia.vuejs.org/) | Современное управление состоянием для Vue |
| **Build** | [Vite](https://vitejs.dev/) | Инструментарий для фронтенда следующего поколения |

## Внешние источники данных

Listify интегрируется с несколькими высококачественными внешними API для обеспечения мгновенного автодополнения и получения богатых метаданных для ваших коллекций:

- **[RAWG API](https://rawg.io/apidocs)**: основной источник для категории **Игры**.
- **[TMDB API](https://www.themoviedb.org/documentation/api)**: обеспечивает поиск для **Фильмов** и **Сериалов**.
- **[Jikan API](https://jikan.moe/)**: бесплатный open-source API для БД MyAnimeList, используется для **Аниме** и **Манги**.
- **[iTunes API](https://developer.apple.com/library/archive/documentation/AudioVideo/Conceptual/iTuneSearchAPI/index.html)**: предоставляет надежный каталог для **Книг** и **Музыки**.

> [!IMPORTANT]
> Некоторые провайдеры (RAWG, TMDB) требуют API-ключ. Если вы хостите приложение самостоятельно, убедитесь, что они правильно настроены в вашем файле `api/.env` для работы функций автодополнения.

## Импорт коллекции из других сервисов

В настройках (`/settings/import` → *Из других сервисов*) можно один раз перенести существующую коллекцию после обязательного предпросмотра:

- **Steam** — укажите ссылку на публичный профиль, SteamID64 или короткое имя. Сервер по `STEAM_API_KEY` вызывает `GetOwnedGames` и `GetRecentlyPlayedGames`: купленные игры становятся *Пройдено*, игры за последние две недели — *Играю*. Часы игры и `rtime_last_played` не переносятся. Профиль и *Сведения об играх* должны быть публичными, иначе интерфейс показывает понятную ошибку приватности и кнопку «Проверить снова». Без `STEAM_API_KEY` эндпоинт возвращает `STEAM_NOT_CONFIGURED`.
- **Letterboxd** — загрузите ZIP из *Настройки → Данные → Экспорт данных*. Сервер читает `watched.csv`, `ratings.csv`, `watchlist.csv` и `likes/films.csv` в памяти (лимиты: ZIP 10 МБ, распакованный архив 50 МБ). Оценки умножаются на 2 до шкалы Listify 1–10, лайки становятся избранным, список просмотра — *В планах*; дневник, рецензии и даты игнорируются.
- **MyAnimeList** — загрузите экспорт Anime List или Manga List (`.xml.gz` или обычный `.xml`) со страницы `myanimelist.net/panel.php?go=export`. Сервер распаковывает и разбирает экспорт в памяти (лимиты: файл 10 МБ, распакованный XML 50 МБ). Статусы MAL напрямую переносятся в статусы Listify, `my_score` 0–10 становится оценкой записи; аниме и манга экспортируются отдельно, поэтому второй файл загрузите после первого импорта. Просмотренные эпизоды и прочитанные главы не переносятся, название импортируется без года.
- **IMDb** — загрузите CSV-экспорт оценок или списка просмотра из *Your Ratings* или *Watchlist* (Export → CSV). Сервер разбирает CSV в памяти (лимит 10 МБ): фильмы и телефильмы попадают в фильмы, сериалы и мини-сериалы — в сериалы, а оценки 1–10 становятся оценкой записи. Оценки становятся *Просмотрено* / *Просмотрено полностью*, список просмотра — *В планах*; эпизоды, видеоигры и другие типы пропускаются. Названия импортируются как `Название (Год)` с годом начала сериала; файлы оценок и списка просмотра загружаются отдельно.

Существующие записи сохраняются, совпадения по нормализованному названию внутри категории пропускаются. Внешние ID, токены и сырые ответы API не сохраняются. Для продакшена условия Steam Web API требуют политику конфиденциальности.

## Защита регистрации

Регистрацию можно защитить self-hosted proof-of-work капчей [ALTCHA](https://altcha.org/) и скрытым honeypot-полем. Сторонние сервисы, аккаунты и API-ключи не нужны: виджет и проверка челленджа работают на стороне Listify. Укажите `ALTCHA_HMAC_SECRET` в `api/.env` (случайная строка из 32 байт в hex) чтобы включить капчу; пустое значение отключает её.

## С чего начать

### Требования

- **Node.js** >= 20.0.0
- **npm** >= 9.0.0
- **PostgreSQL** (запущенный локально или через Docker)

### Быстрый старт через Docker (рекомендуется)

Нужен только Docker с плагином Compose. Node.js и PostgreSQL на хосте **не** требуются.

```bash
cp api/.env.example api/.env   # заполните секреты и ключи внешних API
docker compose up --build
```

| Сервис     | Адрес                   |
| :--------- | :---------------------- |
| Фронтенд   | http://localhost:5173   |
| API        | http://localhost:3001   |
| Swagger    | http://localhost:3001/api/docs |
| PostgreSQL | `localhost:5433`        |

API дожидается готовности Postgres и автоматически применяет миграции при каждом запуске. Папки с исходниками смонтированы в контейнеры, поэтому горячая перезагрузка работает и для фронтенда, и для бэкенда.

### Документация API (Swagger)

Интерактивная OpenAPI-документация отдаётся самим API:

| Адрес | Что это |
| :---- | :------ |
| `/api/docs` | Swagger UI |
| `/api/docs/json` | OpenAPI 3 в JSON |

Документация включена везде, где `NODE_ENV` не равен `production`. Переопределяется переменной `SWAGGER_ENABLED=true|false` в `api/.env`.

Чтобы дергать защищённые эндпоинты: залогиньтесь через `POST /api/auth/login` (или `register`), скопируйте `accessToken` из ответа, нажмите **Authorize** и вставьте токен. Токен сохраняется между перезагрузками страницы.

Эндпоинт `POST /api/auth/refresh` работает в Swagger только если в браузере есть refresh-cookie — она появляется после логина/регистрации, отправленных с того же origin (`http://localhost:3001`). В остальных случаях передайте `refreshToken` в теле запроса.

```bash
docker compose up -d --build   # запустить в фоне
docker compose logs -f         # смотреть логи
docker compose down            # остановить (данные БД сохраняются)
docker compose down -v         # остановить и удалить том с данными БД
```

> [!NOTE]
> После изменения `package.json` в корне или в `api/` пересоберите образы: `docker compose up -d --build`.

### Ручная установка (без Docker)

Шаги ниже описывают запуск всего напрямую на хосте.

### 1. Клонирование и установка

```bash
git clone https://github.com/nightrunner91/listify.git
cd listify
npm install
cd api && npm install && cd ..
```

### 2. Настройка окружения

Создайте файл `.env` в директории `api/`:

```bash
cp api/.env.example api/.env
```

Отредактируйте `api/.env`, указав учетные данные вашей базы данных и секретные ключи.

### 3. Миграция базы данных

```bash
cd api
npm run db:generate
npm run db:migrate
```

### 4. Запуск серверов разработки

**Фронтенд:**
```bash
npm run dev
```

**Бэкенд:**
```bash
cd api
npm run dev
npm run db:studio
```

## Структура проекта

```text
.
├── api/                    # Бэкенд (Node.js + Fastify)
│   ├── src/
│   │   ├── db/             # Соединение с БД и схемы Drizzle
│   │   ├── routes/         # API эндпоинты (Auth, Records, Lists)
│   │   ├── plugins/        # Плагины Fastify (i18n, Rate limit и др.)
│   │   ├── middleware/     # Кастомные хуки Fastify
│   │   ├── services/       # Слой бизнес-логики
│   │   └── app.js          # Настройка приложения Fastify
│   └── drizzle/            # Файлы миграций SQL
│
├── src/                    # Фронтенд (Vue 3 + Vite)
│   ├── api/                # Конфигурация API-клиента
│   ├── components/         # Переиспользуемые UI-компоненты
│   ├── features/           # Компоненты и логика на основе фич
│   ├── i18n/               # Файлы локализации
│   ├── router/             # Конфигурация Vue Router
│   ├── stores/             # Управление состоянием Pinia
│   ├── views/              # Основные страницы приложения
│   └── theme.config.js     # Переопределения темы Naive UI
├── public/                 # Статические ресурсы и фавикон
└── package.json            # Корневые скрипты и зависимости
```

## Участие в разработке

Вклад в проект — это то, что делает сообщество open-source таким удивительным местом для обучения, вдохновения и творчества. Любой ваш вклад **очень ценится**.

1. Сделайте форк проекта
2. Создайте свою ветку фичи (`git checkout -b feature/AmazingFeature`)
3. Зафиксируйте свои изменения (`git commit -m 'Add some AmazingFeature'`)
4. Отправьте изменения в ветку (`git push origin feature/AmazingFeature`)
5. Откройте Pull Request

## Лицензия

Распространяется под лицензией GNU Affero General Public License v3.0. Смотрите `LICENSE` для получения дополнительной информации.

---

<p align="center">
  Сделано c ❤ <a href="https://t.me/nightrunner91">nightrunner91</a>
</p>
