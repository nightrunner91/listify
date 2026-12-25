# 016 — Исследование источников экспорта для импорта в Listify

- **Статус**: RESEARCH (не план реализации)
- **Дата проверки**: 2026-12-24
- **Область**: будущие источники для `/settings/import` → «Из других сервисов»
- **Уже есть**: Steam (`games`), Letterboxd (`films`)
- **Цель**: собрать сервисы, чьи собственные данные можно использовать как вход для импорта в Listify, и оценить их по формату, доступу и маппингу в модель записей.

## Критерии оценки

1. **Официальный путь**: экспорт из настроек сервиса или документированный API, без скрейпинга и приватных токенов.
2. **Доступ**: в идеале файл (как Letterboxd) или публичный username/API (как Steam); OAuth и серверные ключи — отдельный уровень сложности.
3. **Маппинг в Listify**: статус → `label`, оценка → `score` 0–5 с шагом 0.5 (например, 2,5), избранное → `liked`, название → `title` в формате, совместимом с поиском Listify.
4. **Стабильность**: формат не обязан быть документирован, но должен быть предсказуемым и покрываться фикстурами.
5. **Бесплатность и лимиты**: платные тарифы и экспорт «по письму/через N дней» допустимы, но должны быть понятны в инструкции.

## Модель Listify, под которую делаем маппинг

Категории и допустимые статусы (`src/stores/records.store.js`):

| Категория | Статусы |
|---|---|
| `games` | `playing_now`, `plan_to_play`, `on_hold`, `completed`, `dropped` |
| `tvshows` | `watching_ongoing`, `watching_now`, `plan_to_watch`, `on_hold`, `watched_all`, `dropped` |
| `films` | `plan_to_watch`, `watched`, `dropped` |
| `anime` | `watching_ongoing`, `watching_now`, `plan_to_watch`, `on_hold`, `watched_all`, `dropped` |
| `manga` | `read_ongoing`, `read_now`, `plan_to_read`, `on_hold`, `read`, `dropped` |
| `books` | `read_now`, `plan_to_read`, `on_hold`, `read`, `dropped` |
| `music` | `listening_now`, `on_repeat`, `plan_to_listen`, `listened_all`, `dropped` |

Поля записи: `title`, `label`, `score` (0–5 с шагом 0.5), `liked`, `season`, `episode` (есть только у части категорий в UI).

Формат `title`, который генерирует поиск Listify (`api/src/services/external.service.js`) — важно для дедупликации по точному нормализованному названию:

- игры — `Name (Year)` (RAWG);
- фильмы/сериалы — `Title (Year)` (TMDB);
- аниме/манга — `Title (Year)` (Jikan);
- книги/музыка — `Title - Creator (Year)` (iTunes: книга/трек + автор/исполнитель).

Из существующих импортов: Letterboxd уже делает `Name (Year)` для фильмов, Steam — только `Name` без года (осознанное ограничение). Новым источникам лучше по возможности следовать формату поиска, иначе дедуп с ручными записями будет чаще промахиваться.

---

## 1. Фильмы и сериалы

### Trakt — фильмы + сериалы — **высокий приоритет**

- **Как получить**: `trakt.tv/settings/data` → Data → Raw Export → Export now. ZIP приходит ссылкой на почту, JSON-экспорт бесплатный (CSV — для VIP).
- **Формат**: ZIP с плоскими JSON-файлами, постранично: `watched-history-N.json`, `ratings-movies*.json`, `ratings-shows*.json`, `lists-watchlist*.json`, `lists-lists.json`, файлы кастомных списков, collection/comments/notes. Формат файлов совпадает с ответами Trakt API.
- **Маппинг**:
  - фильм в `watched-history` или `ratings-movies` → `films: watched`; оценка 1–10 из `ratings` → `score` напрямую;
  - сериал: эпизоды в `watched-history` → `tvshows` с вычислением последнего просмотренного `season`/`episode` (поля в БД есть); правило статуса при частичном просмотре (`watching_now` или `watched_all`) нужно выбрать отдельно;
  - `lists-watchlist` → `plan_to_watch`, если нет более сильного статуса;
  - favorites/кастомные списки в экспорте есть; можно маппить favorites в `liked` или вынести в отдельное решение.
- **Плюсы**: бесплатно, без OAuth и серверного ключа, один файл на две категории, богатые данные (сезоны/эпизоды, рейтинги, watchlist, списки).
- **Риски**: ZIP может быть большим (сотни МБ в распакованном виде у больших библиотек) — нужны лимиты и потоковая/выборочная обработка; имена файлов и пагинация не документированы, нужны фикстуры с реального экспорта; явного show-level «dropped» в простом виде нет (есть hidden progress — проверить).

### IMDb — фильмы + сериалы — **высокий приоритет**

- **Как получить**: `Your Ratings` → Export → CSV; `Watchlist` → Export → CSV. Бесплатно, без OAuth. Также есть общий GDPR-запрос всех данных, но CSV проще.
- **Формат**: CSV. Ratings: `Const` (IMDb ID), `Your Rating` 1–10, `Title`, `Title Type`, `Year`, `Genres`, `Directors`, и др. Watchlist: `Position`, `Const`, `Title`, `Title Type`, `Year`, `Your Rating` и др.
- **Маппинг**:
  - `Title Type` `movie`/`tvMovie` → `films`; `tvSeries`/`tvMiniSeries` → `tvshows`; `tvEpisode`, `videoGame` и прочее — пропускать или решать отдельно;
  - Ratings → `watched` / `watched_all` + `score` напрямую; Watchlist → `plan_to_watch`;
  - в ratings нет «просмотрено без оценки» — IMDb вообще не хранит отдельный watched-статус, это нормальное ограничение;
  - нужен сценарий загрузки двух файлов (ratings + watchlist) или отдельного шага.
- **Плюсы**: огромная аудитория, простой CSV, оценки 1–10 без конвертации, ID для сопоставления.
- **Риски**: два файла, названия колонок могут меняться (читать по заголовкам), сериалы/эпизоды требуют фильтрации.

### Simkl — фильмы + сериалы + аниме — **средний/высокий приоритет**

- **Как получить**: `simkl.com/apps/backup` — JSON-бэкап ZIP (по официальным докам ручное скачивание доступно, но условия/лимиты менялись: часть форматов PRO/VIP, проверить актуальный тариф); CSV-бэкап — PRO; API — OAuth 2.0 (OAuth или device/PIN), приложение регистрируется в developer settings.
- **Формат**: ZIP с JSON (`watchlists.json`/`SimklBackup.json`, `list-*.json`), полная история по эпизодам; API `GET /sync/all-items/{type}/{status}`.
- **Маппинг**: у Simkl явные статусы `watching`, `plan to watch`, `completed`, `dropped`, `on hold` для `movie`, `tv`, `anime` и рейтинг 1–10 — практически идеальное совпадение с `tvshows`/`anime`/`films`. Статус `watching` для аниме/сериалов → `watching_now` (или `watching_ongoing` по правилу), `completed` → `watched_all`/`finished`, `on hold` → `on_hold`.
- **Плюсы**: лучший по полноте статусов источник для сериалов и аниме; покрывает 3 категории.
- **Риски**: бесплатность и формат бэкапа нестабильны; API требует OAuth-инфраструктуры и клиентского секрета на сервере; для публичных пользователей API всё равно требует user token (AUTH V2).

### Kinorium — фильмы + сериалы — **средний приоритет (RU-аудитория)**

- **Как получить**: экспорт данных в настройках (`ru.kinorium.com/settings/`), по данным сторонних импортёров файл приходит CSV/TSV (в т.ч. письмом); есть неофициальные данные о Excel/TSV-бэкапе.
- **Маппинг**: оценки и статусы просмотра/watchlist; шкала и точные колонки требуют проверки на реальном файле.
- **Плюсы**: популярен у русскоязычных пользователей, покрывает фильмы и сериалы.
- **Риски**: формат не документирован, меняется; проверить, что отдаёт текущий экспорт.

### Что не подходит

- **TV Time** — сервис закрыт 15.07.2026, данные удалены, экспорт больше недоступен; можно принимать только старые ZIP, но это не источник для новых пользователей.
- **Serializd** — официального экспорта нет (FAQ прямо говорит, что только планируется); приватный API/расширения — не брать.
- **Plex / Jellyfin / Netflix** — нет пользовательского экспорта библиотеки/статусов в подходящем виде; история просмотров Netflix — не список трекера.

---

## 2. Аниме и манга

### MyAnimeList — аниме + манга — **высокий приоритет**

- **Как получить**: `myanimelist.net/panel.php?go=export`, выбрать Anime List или Manga List, скачать `.xml.gz` (отдельный файл на каждый список). Бесплатно, без OAuth.
- **Формат**: gzip-XML в формате MAL. В `<anime>`/`<manga>` есть `series_animedb_id`, `series_title`, `series_type`, `my_status`, `my_score` (0–10), `my_watched_episodes`/`my_read_chapters`, `my_read_volumes`, даты; статусы: watching/reading, completed, on-hold, dropped, plan to watch/read.
- **Маппинг**: статусы и оценки ложатся напрямую: `my_score` 0–10 → `score` 0–5 (деление на 2 с шагом 0.5); `Watching/Reading` → `watching_now`/`read_now`, `Completed` → `watched_all`/`read`, `On-Hold` → `on_hold`, `Dropped` → `dropped`, `Plan to Watch/Read` → `plan_to_watch`/`plan_to_read`. Год в XML может отсутствовать — либо брать `Title` без года, либо дозаполнять год через Jikan по MAL ID (Jikan уже используется в проекте). Прогресс эпизодов/глав в `records` напрямую не хранится (`season`/`episode` — не абсолютный прогресс), поэтому его либо не переносить, либо решить продуктово.
- **Плюсы**: массовый сервис, два файла, простой и стабильный XML, уже знакомый Jikan.
- **Риски**: `.xml.gz` требует `zlib.gunzip` (встроен в Node) и XML-парсера (`fast-xml-parser`); два файла; оценки могут быть 0 (не оценено).

### AniList — аниме + манга — **высокий приоритет**

- **Как получить**: публичный GraphQL API `https://graphql.anilist.co` по `userName` без авторизации, если список публичный (как Steam по username); приватные списки — OAuth. Официальный GDPR JSON в настройках аккаунта — это дамп аккаунта, не готовый файл списка (по отзывам, без удобных названий), для импорта не подходит.
- **Формат**: запрос `MediaListCollection(userName, type: ANIME|MANGA)` → группы статусов `CURRENT`, `REPEATING`, `COMPLETED`, `PAUSED` (on hold), `DROPPED`, `PLANNING`; в записях есть `score(format: POINT_10)` / `scoreRaw` (0–100 в зависимости от настроек аккаунта — обязательно фиксировать формат или делить `scoreRaw` на 10), прогресс, даты, `media.title` и `startDate`.
- **Маппинг**: статусы почти один-в-один; рейтинг нормализовать к 0–5 с шагом 0.5; названия + год из `media.startDate` → `Title (Year)` (близко к Jikan).
- **Плюсы**: не нужен файл и OAuth для публичных списков; один запрос на две категории; популярен у аниме-аудитории.
- **Риски**: у пользователя список должен быть публичным (иначе понятная ошибка + инструкция); rate limit GraphQL; `score` зависит от формата аккаунта, если не передать `format`; лимит `MediaListCollection` — 11 000 самых недавно обновлённых записей.

### Shikimori — аниме + манга — **средний/высокий приоритет (RU-аудитория)**

- **Как получить**: настройки профиля → «Список аниме и манги» → «Экспортировать список»: XML (MAL-совместимый) или JSON, отдельно аниме и манга. Бесплатно, без OAuth.
- **Маппинг**: XML совместим с MAL, можно переиспользовать парсер MAL; JSON — свой парсер. Статусы/оценки/прогресс аналогичны MAL.
- **Плюсы**: очень популярен среди русскоязычных аниме-трекеров, минимальная интеграция после MAL-парсера.
- **Риски**: несколько зеркал домена (`shikimori.one`/`.io`); ссылка на настройки может меняться; формат JSON стоит зафиксировать фикстурой.

### Kitsu — аниме + манга — **низкий/средний приоритет**

- **Как получить**: Settings → Export → скачать anime/manga library (XML, по данным сообщества ссылки доступны не на всех аккаунтах); либо публичный JSON:API `kitsu.io/api/edge` (каталог без ключа, пользовательские библиотеки — OAuth).
- **Маппинг**: статусы/оценки/прогресс есть; XML MAL-совместимый, но часть тайтлов без MAL ID теряется.
- **Риски**: доступность кнопки экспорта зависит от аккаунта, API OAuth для приватных списков; аудитория меньше, чем у MAL/AniList/Shikimori.

### Anime-Planet — аниме + манга — **низкий приоритет**

- **Как получить**: `anime-planet.com/users/export_list.php`, отдельные файлы аниме и манги (JSON/XML-бэкап).
- **Риски**: формат заявлен как backup, а не стабильный публичный контракт; аудитория меньше.

### Что не подходит

- **Kitsu/AniList через сторонние экспортёры** — не нужны, если есть официальный API/экспорт.
- **MangaDex** — это библиотека чтения/фолловинги, не трекер статусов аниме/манги в нужном смысле.

---

## 3. Книги

### Goodreads — книги — **высокий приоритет**

- **Как получить**: My Books → Tools → Import and export → Export Library → CSV (`goodreads_library_export.csv`). Бесплатно, без OAuth.
- **Формат**: CSV, колонки: `Book Id`, `Title`, `Author`, `ISBN`, `ISBN13`, `My Rating` (0–5, 0 = без оценки), `Original Publication Year`, `Date Read`, `Bookshelves`, `Exclusive Shelf` (`read`, `currently-reading`, `to-read` или кастомный), `My Review`, `Read Count` и др.
- **Маппинг**:
  - `Exclusive Shelf`: `read` → `read`; `currently-reading` → `read_now`; `to-read` → `plan_to_read`; кастомные `did-not-finish`/`dnf` → `dropped` (по согласованному списку названий), `on-hold` → `on_hold`;
  - `My Rating` 1–5 → `score` 0–5 напрямую, 0 → 0;
  - `Title` содержит серию в скобках (`Dune (Dune, #1)`) — очищать или оставлять? Для совпадения с поиском iTunes лучше `Title - Author (Year)`, год из `Original Publication Year`/`Year Published`;
  - лайк не выдумывать (или считать 5★ → `liked`, это продуктовое решение).
- **Плюсы**: крупнейшая книжная соцсеть, один CSV, огромные библиотеки, все нужные поля.
- **Риски**: формат менялся (кастомные полки); `Title` с сериями; 0 = нет оценки; эксклюзивные кастомные полки нужно трактовать явно.

### StoryGraph — книги — **высокий приоритет**

- **Как получить**: Manage Account → Manage Your Data → Export StoryGraph Library → Generate export; CSV приходит ссылкой на почту, ссылка живёт ограниченное время (по отзывам ~30 дней).
- **Формат**: CSV, по строке на книгу: `Title`, `Authors`, `Contributors`, `ISBN/UID`, `Format`, `Read Status` (`read`, `currently reading`, `to-read`, `did-not-finish`), `Date Added`, `Last Date Read`, `Dates Read`, `Read Count`, `Star Rating` (до четверти звезды), `Review`, `Moods`, `Pace`, `Content Warnings`, `Tags`, `Owned?`.
- **Маппинг**: статусы почти прямые (`did-not-finish` → `dropped`); `Star Rating` 0.25–5 → `score` 0–5 с округлением до шага 0.5 (например, `Math.round(rating * 2) / 2`); `Title - Authors (Year)` — года в экспорте может не быть (по отзывам, publication year отсутствует), тогда без года.
- **Плюсы**: современный конкурент Goodreads, один CSV, богатые статусы, включая DNF.
- **Риски**: ссылка на скачивание по email, истекает; quarter-star рейтинг; формат колонок стоит проверить на реальном файле.

### Hardcover — книги — **средний приоритет**

- **Как получить**: `hardcover.app/account/exports` — JSON/CSV экспорт пользовательских данных (появился после 2023); также GraphQL API с личным API-ключом (`read:library`), включая `user_books`.
- **Маппинг**: статусы чтения, оценки, прогресс/журнал; поля брать из реального экспорта/API.
- **Плюсы**: современный сервис, есть и файл, и API.
- **Риски**: аудитория меньше; API в бете; формат экспорта может меняться.

### BookWyrm — книги — **низкий приоритет**

- **Как получить**: Settings → Data → Export Book List → CSV (плюс полный аккаунт-архив `tar.gz`, но он не нужен).
- **Формат**: CSV со статусами полок, оценками, датами, ISBN; у разных инстансов могут быть нюансы.
- **Плюсы**: федеративный open-source, явный CSV-экспорт.
- **Риски**: нишевая аудитория, инстансы и версии различаются.

### LibraryThing — книги — **низкий приоритет**

- **Как получить**: More → Import/Export (`librarything.com/export`), форматы TSV, JSON, Excel, MARC; выгрузка ставится в очередь.
- **Маппинг**: это в первую очередь каталог (теги, коллекции), статус прочтения выражен слабо; для Listify придётся выбирать правило (`Read`-коллекция/дата чтения).
- **Риски**: TSV с 49 колонками и BOM; статусы неоднозначны.

### Open Library — книги — **низкий приоритет**

- **Как получить**: My Books → Import/Export (CSV), либо публичный JSON `openlibrary.org/people/{user}/books/{want-to-read|currently-reading|already-read}.json`; приватный доступ без OAuth (cookie), для сторонних приложений OAuth-чтения чтения-лога на момент проверки ещё обсуждается.
- **Маппинг**: три полки, рейтинг/обзоры в отдельных полях; для публичных логов можно по username.
- **Риски**: слабый API для приватных списков, мало данных.

### Calibre — локальная библиотека — **вне сервисов**

- Не облачный сервис, но часто встречается: экспорт CSV/`metadata.db` с полками и оценками. Можно рассматривать как локальный файл-источник отдельно от онлайн-сервисов.

---

## 4. Игры

### Steam — игры — **уже есть**

- `GetOwnedGames` + `GetRecentlyPlayedGames` по `STEAM_API_KEY`; без изменений.

### HowLongToBeat — игры — **средний приоритет**

- **Как получить**: Options → Manage Game Lists → All Playthrough Data → экспорт CSV. Бесплатно, без OAuth.
- **Формат**: широкий CSV с названием, платформой, чекбоксами списков (`Playing`, `Backlog`, `Replay`, `Stalled`, `Blocked`, `Completed`, `Retired`), временем прохождения, оценкой/обзором, заметками, датами; один и тот же тайтл может иметь несколько playthrough-строк.
- **Маппинг**:
  - `Completed`/`Replay` → `completed`, `Playing` → `playing_now`, `Backlog` → `plan_to_play`, `Stalled`/`Blocked` → `on_hold` (или `dropped` для `Retired`), `Retired` → `dropped`;
  - игра может быть в нескольких списках одновременно — нужен приоритет (например, Completed > Playing > On hold > Backlog);
  - оценка в HLTB — шкала 0–100 (или review score), конвертировать в 0–5 с шагом 0.5.
- **Плюсы**: популярный игровой трекер, официальный CSV, есть статусы, которых нет в Steam (backlog, dropped, on hold).
- **Риски**: нестандартная «широкая» таблица с галочками, дубли по платформам/прохождениям; время прохождения Listify не хранит.

### MyVideoGameList (MVGL) — игры — **реализован**

- **Как получить**: войти в аккаунт на `myvideogamelist.com`, открыть свой список игр; в October 2026 changelog заявлено «Restored downloads of your complete game list as CSV or JSON». Экспорт только для владельца списка, бесплатно, без OAuth и API-ключей.
- **Статусы в списке** (видны на публичных `/list/{username}`): `Playing`, `Replaying`, `Continuously Playing`, `Completed`, `On Hold`, `Dropped`, `Plan to Play`; всего 7, на одну запись — один статус, но одна игра может встречаться несколько раз (разные платформы/издания).
- **Оценка**: целое 1–10 в колонке Rating (на публичных страницах встречаются 5–10, отсутствие оценки — прочерк); переводится в Listify `score` делением на 2 (`10 → 5`, `7 → 3.5`, прочерк → 0).
- **Маппинг**:
  - `Playing` / `Continuously Playing` → `playing_now`;
  - `Replaying` → `completed` (или `playing_now` — продуктовое решение; в списке это повторное прохождение уже пройденной игры);
  - `Completed` → `completed`, `On Hold` → `on_hold`, `Dropped` → `dropped`, `Plan to Play` → `plan_to_play`;
  - дубли по названию (разные платформы) схлопывать с приоритетом `completed > playing_now > dropped > on_hold > plan_to_play`, оценку брать максимальную;
  - `liked` не выводить: Favorites — отдельная страница `/favorites/{username}`, в экспорт списка игр скорее всего не входит; Wishlist (`/wishlist/{username}`) тоже отдельный список и, вероятно, не входит в «complete game list» — проверить на реальном экспорте.
- **Название**: на публичных страницах только `Name` без года релиза; совпадение с форматом поиска Listify `Name (Year)` не гарантировано — дедуп с ручными записями будет промахиваться, как у Steam. Платформа, Ownership Type, Priority, даты, Difficulty, Hours в экспорте могут быть, но Listify их не хранит.
- **Плюсы**: официальный экспорт (CSV/JSON), 7 статусов лучше Steam и сопоставимы с HLTB; есть оценки и backlog/dropped/on hold; нишевый, но профильный игровой трекер.
- **Риски**: точные имена колонок/структура JSON не видны без входа — нужна фикстура реального экспорта; публичного API нет (запрос на features.myvideogamelist.com с 2020 года открыт), поэтому только ручная загрузка файла пользователем; неизвестна нумерация/шкала оценок в самом файле (проверить 1–10 vs 1–5); год релиза и избранное в списке отсутствуют.

### Что не подходит / только неофициально

- **GOG** — официального экспорта нет; только скрипты/консоль/кэш Heroic/Galaxy DB. Не брать как официальный источник.
- **Epic Games** — официального API/экспорта библиотеки нет (Epic прямо отвечает, что endpoint отсутствует); Legendary CLI/расширения — сторонние. Можно принять только как «пользователь принёс JSON от Legendary», но это отдельное решение.
- **PlayStation / Xbox / Nintendo** — официального экспорта библиотеки нет; PSN-скрипты требуют приватный `npsso` cookie. Не брать.
- **Backloggd** — официального экспорта нет (в роадмапе); только расширения и скрипты. Не брать.
- **Playnite** — локальный лаунчер с плагином экспорта CSV; не сервис, но возможен как локальный файл-источник.

---

## 5. Музыка

Важно: Listify хранит музыку как треки (поиск идёт через iTunes `musicTrack`, подпись `Track - Artist (Year)`), а не как альбомы. У большинства музыкальных сервисов экспорт — это артисты/альбомы/плейлисты или история прослушиваний, поэтому здесь нужнее всего продуктовое решение: что считаем записью в `music` и какой статус ставим по умолчанию.

### Spotify — музыка — **средний приоритет (после решения по модели)**

- **Как получить**:
  - Account Privacy → Download your data → пакет **Account data** (JSON, ссылка на почту): `YourLibrary.json` (saved tracks/albums/artists/shows), `Playlist*.json`, `StreamingHistory*.json`; либо
  - Web API OAuth (scope `user-library-read`, `playlist-read-private`): `/me/tracks`, `/me/albums`, `/me/artists`, `/me/playlists`.
- **Формат**: `YourLibrary.json` — `{ tracks: [{ artist, album, track, uri }], albums: [...], artists: [...] }`; в файле нет года релиза и оценок/статусов. API отдаёт `album.release_date` и ID.
- **Маппинг (предложение)**: saved tracks → `music`; статус по умолчанию — `on_repeat` (или `listened_all`, решить продуктово), `liked` не выдумывать; `title` собирать как `Track - Artist` (год — только через API). Альбомы из `YourLibrary.json` либо не переносить, либо разворачивать в треки через API (в файле состава альбомов нет).
- **Плюсы**: массовый сервис, есть официальный JSON без OAuth.
- **Риски**: формат `YourLibrary.json` не документирован как контракт; нет статусов/оценок; несовпадение «трек vs альбом» и формата title с iTunes-поиском; большие плейлисты.

### Discogs — музыка (релизы/альбомы) — **средний приоритет, если альбомы допустимы**

- **Как получить**: Collection → Export My Collection → Request Data Export; Wantlist → Export My Wantlist; CSV приходит на почту/становится доступным после запроса. Бесплатно.
- **Формат**: CSV по строке на релиз: `Artist`, `Title`, `Label`, `Format`, `Released`, `Rating` (0–5), `release_id`, `CollectionFolder`, `Date Added`, заметки и состояния.
- **Маппинг**: Collection → `listened_all` (или `on_repeat`), Wantlist → `plan_to_listen`; `Rating` 0–5 → `score` 0–5 напрямую; `title` — `Artist - Title (Year)` (это альбом, а не трек — совместимость с iTunes-поиском ограничена).
- **Плюсы**: стабильный CSV, явные коллекция/вишлист, RU/международная аудитория коллекционеров.
- **Риски**: альбомная модель против трековой в Listify; нет статусов прослушивания; запрос экспорта асинхронный (письмо).

### Apple Music — музыка — **низкий/средний приоритет**

- **Как получить**: на Mac в приложении Music → File → Library → Export Library (XML) или Export Playlist (XML/TXT); либо `privacy.apple.com` → Request a copy of your data → Apple Media Services (CSV/JSON, включая `Apple Music Play Activity.csv`).
- **Маппинг**: XML содержит медиатеку/плейлисты, но нет статусов/оценок; play activity — история прослушиваний, а не сохранённая коллекция.
- **Риски**: Mac-only для XML; privacy-экспорт только по запросу и с задержкой; для Listify мало полезных статусов.

### Deezer — музыка — **низкий приоритет**

- **Как получить**: Private information → Personal Data → Request my data; два письма, до 7 дней, ссылка 30 дней.
- **Формат**: архив с файлами (по отзывам — Excel `.xlsx`/JSON/CSV), есть избранные артисты/альбомы/треки, плейлисты, история прослушиваний.
- **Риски**: долго, формат не документирован, для `.xlsx` нужен отдельный парсер (SheetJS и т.п.).

### ListenBrainz — музыка — **низкий приоритет**

- **Как получить**: Settings → Export data (ZIP с `listens/<year>/<month>.jsonl`, `feedback.jsonl`) или API экспорта с user token.
- **Маппинг**: это история прослушиваний (scrobbles), а не коллекция; можно схлопнуть в уникальные треки, но статус/оценка отсутствуют, а размер истории огромный.
- **Риски**: тысячи/миллионы записей, лимит 10 000 записей в импорте Listify; низкая ценность для коллекции.

### Что не подходит

- **Last.fm** — официального экспорта из настроек нет; только публичный API (`user.getRecentTracks`, `user.getLovedTracks`) с API-ключом и сторонние CSV-утилиты. Не брать в первую очередь.
- **MusicBrainz** — коллекции доступны через API (JSON/XML; приватные — с авторизацией), но пользовательского файла экспорта нет.
- **Bandcamp** — официального экспорта коллекции/вишлиста нет, только сторонние скрипты/расширения.
- **YouTube Music / Google Takeout** — плейлисты/история, но нет нормального экспорта медиатеки со статусами; отдельно проверять при необходимости.

---

## Итоговая рекомендация по порядку внедрения

### Волна 1 — файлы без OAuth, максимальная отдача (следующие кандидаты)

1. **Trakt** (`films` + `tvshows`, ZIP JSON) — закрывает сериалы и фильмы, бесплатно, без ключей; главная сложность — ZIP-лимиты и правило статусов сериалов.
2. **MyAnimeList** (`anime` + `manga`, `.xml.gz`) — лучший вход для аниме/манги; переиспользовать gzip + XML-парсер, затем **Shikimori** почти бесплатно поверх MAL-формата.
3. **IMDb** (`films` + `tvshows`, CSV ratings/watchlist) — простая интеграция, большая аудитория.
4. **Goodreads** (`books`, CSV) — самая большая книжная библиотека, простой формат.
5. **StoryGraph** (`books`, CSV) — второй книжный источник после Goodreads, почти без дополнительной работы (другой маппинг колонок/статусов).

### Волна 2 — username/API и нишевые файлы

6. **AniList** (`anime` + `manga`, публичный GraphQL по username, как Steam) — не требует файла, но нужен GraphQL-клиент и обработка приватности/лимитов.
7. **HowLongToBeat** (`games`, CSV) — логичное расширение после Steam.
8. **MyVideoGameList** (`games`, CSV/JSON) — второй игровой файловый источник после HLTB; нужна фикстура реального экспорта.
9. **Hardcover** (`books`, JSON/CSV) — если нужен третий книжный сервис.
10. **Kinorium** (`films` + `tvshows`, CSV) — для RU-аудитории, после проверки реального формата.

### Волна 3 — OAuth/API или неудобные форматы

11. **Simkl** (`films` + `tvshows` + `anime`, OAuth 2.0 + JSON) — лучший маппинг статусов, но требует OAuth-инфраструктуры и клиентского секрета.
12. **Spotify** (`music`, Account data JSON или OAuth API) — только после решения, как Listify хранит музыку (трек/альбом, статус по умолчанию).
13. **Discogs** (`music`, CSV) — если принимаем альбомы как записи.
14. **MyShows** (`tvshows` + `films`, публичный JSON-RPC v3 по логину) — для RU-аудитории; без OAuth в v1.

### Точечные кандидаты на будущее

BookWyrm, LibraryThing, Open Library, Kitsu, Anime-Planet, Deezer, Apple Music — брать при запросе от пользователей: формат доступен, но аудитория/качество маппинга заметно ниже.

### Не брать как официальные источники

GOG, Epic Games, PlayStation, Xbox, Nintendo, Backloggd, Serializd, TV Time (закрыт), Last.fm, MusicBrainz, Bandcamp — только скрейпинг/неофициальные API/приватные токены.

---

## Технические последствия для текущей архитектуры

1. **`EXTERNAL_SOURCES` сейчас один источник = одна категория** (`api/src/services/import.service.js`). Trakt, IMDb, Simkl, MAL, AniList, Shikimori, Kitsu покрывают 2–3 категории. Нужен формат вида:
   ```js
   trakt: {
     categories: {
       films: ['plan_to_watch', 'watched', 'dropped'],
       tvshows: ['watching_ongoing', 'watching_now', 'plan_to_watch', 'on_hold', 'watched_all', 'dropped'],
     },
   }
   ```
   и валидация commit по набору категорий источника, а не по одной.
2. **`ImportPreview.vue` и `import.store.js` завязаны на `source`** (`steam` → `games`, иначе `films`). Для мультикатегорийного предпросмотра нужны группировка/иконки по `category` и общий экран сводки по нескольким категориям.
3. **Парсеры и зависимости**: `papaparse` и `fflate` уже есть; для MAL/Shikimori нужен XML-парсер (например `fast-xml-parser`) и `node:zlib` для `.xml.gz`; JSON — штатный `JSON.parse`; `.xlsx` (Deezer) — только если дойдём до него.
4. **Лимиты**: текущий commit принимает до 10 000 записей и тело до 5 МБ; большие Trakt/Spotify-библиотеки нужно либо ужимать в предпросмотре, либо поднимать лимит тела/делать потоковую загрузку. ZIP — только в память, с лимитами размера файла и распакованного объёма, как у Letterboxd.
5. **Формат `title` и дедупликация**: дедуп точный по нормализованному названию внутри категории. Для фильмов/сериалов/аниме/манги логично `Title (Year)` (как TMDB/Jikan/Letterboxd), для книг/музыки — `Title - Author/Artist (Year)` (как iTunes), с оговоркой, что если года/автора нет в источнике, совпадение с ручной записью может не сработать. Нужны фикстуры на реальные форматы Trakt/MAL/Goodreads/StoryGraph.
6. **Статусы и шкалы**: Listify хранит `score` 0–5 с шагом 0.5. Для каждой новой категории нужно явно зафиксировать таблицу маппинга и правило округления оценок: Goodreads 1–5 → 0–5 напрямую; StoryGraph 0.25–5 → 0–5 с округлением до 0.5; HLTB 0–100 → 0–5; Discogs 0–5 → 0–5 напрямую; Trakt/IMDb/Simkl — 1–10 делить на 2; MAL/Shikimori/AniList — пересчёт в 0–5 с шагом 0.5; MyShows 1–5 (включая половины) → 0–5 напрямую. Для `liked` использовать только явный источник (лайк/избранное), не выводить из высокой оценки без продуктового решения.
7. **Прогресс сезонов/эпизодов**: в `records` есть только `season` и `episode`, без абсолютного прогресса; Trakt/Simkl/MyShows могут дать последний просмотренный эпизод, MAL/AniList дают число эпизодов/глав — не путать эти поля. Для MyShows прогресс эпизодов в v1 игнорируется.
8. **UI/i18n**: карточки источников и инструкции (куда идти за экспортом, какие файлы грузить, какие ограничения) на 8 локалей; для источников с двумя файлами — мультизагрузка или пошаговый ввод; для username-источников — инструкция про публичность списка (как у Steam).

## Проверенные источники (на 2026-12-24)

- Trakt: `trakt.tv/settings/data`, сторонние описания структуры экспорта (trovie.co/guides/export-from-trakt, docs.ryot.io/importing/trakt, примеры парсеров на GitHub).
- IMDb: `help.imdb.com` (Ratings FAQ, Lists FAQ, Request my data), разбор колонок CSV (achriom.com, library.cublya.com).
- Simkl: `simkl.com/apps/backup`, `docs.simkl.org` (Export Data Formats, Export Options), `api.simkl.org` (Authentication / AUTH V2).
- MyAnimeList: `myanimelist.net/panel.php?go=export`, FAQ/гайды (bingesenpai.com, powerscale.app), документация по импорту MAL XML.
- AniList: `docs.anilist.co` (Authentication, Media List, MediaListCollection, ScoreFormat), обсуждения GDPR-дампа на форуме AniList.
- Shikimori: `shikimori.io/forum/site/29524`, инструкции пользователей по экспорту XML/JSON в настройках профиля.
- Kitsu: `kitsu.app/settings/exports`, обсуждения экспортёра/API Kitsu.
- Goodreads: `help.goodreads.com/s/article/000001100`, разбор колонок CSV (pagestruck.app, bookzenshelf.app и др.).
- StoryGraph: `app.thestorygraph.com/user-export` (Manage Account), обзоры экспорта (bookzenshelf.app, slowreadapp.com, reado.app).
- Hardcover: `hardcover.app/account/exports`, `docs.hardcover.app` (API, Getting Books in Your Library).
- BookWyrm: `docs.joinbookwyrm.com/settings-data.html`.
- LibraryThing: `librarything.com/export`, `librarything.com/import_export.php`.
- Open Library: `openlibrary.org/dev/docs/api/mybooks`, FAQ/новости My Books.
- HowLongToBeat: `howlongtobeat.com` (Options → Manage Game Lists → All Playthrough Data), пример CSV.
- MyVideoGameList: `myvideogamelist.com` (changelog за октябрь 2026 — downloads of complete game list as CSV or JSON; публичные `/list/{username}` — статусы 1–10; `/favorites/{username}` и `/wishlist/{username}` отдельно), features.myvideogamelist.com/posts/17 (API не реализован).
- GOG/Epic/PlayStation/Xbox/Nintendo/Backloggd/Serializd: официальные ответы и форумы об отсутствии экспорта; TV Time — официальное объявление о закрытии 15.07.2026.
- Spotify: `support.spotify.com` (Understanding your data), `developer.spotify.com` (saved albums endpoint), разбор `YourLibrary.json`.
- Discogs: `support.discogs.com` (Collection/Wantlist export), пример CSV.
- Apple Music: `support.apple.com` (Export Library), `privacy.apple.com` (Request a copy of your data).
- Deezer: `support.deezer.com` (How to Request your data).
- ListenBrainz: `listenbrainz.readthedocs.io/en/latest/users/api/export.html`.
- Last.fm: `last.fm/api`, обзоры отсутствия штатного экспорта.
- MusicBrainz: `musicbrainz.org/doc/Collections`, API.
- Bandcamp: обсуждения/скрипты экспорта (официального экспорта нет).
