# 017 — Исследование музыкальных источников для импорта в Listify

- **Статус**: RESEARCH (не план реализации)
- **Дата проверки**: 2026-12-25
- **Область**: будущий источник `music` для `/settings/import` → «Из других сервисов»
- **Связанный документ**: [016](016-external-import-sources-research.md), раздел 5 «Музыка»
- **Цель**: разобрать, какие сервисы хранят музыкальную библиотеку, избранное и оценки,
  что из них реально выгрузить официальным путём и что из этого ложится в модель `music`
  в Listify.

## 1. Что уже умеет Listify

### Модель записи `music`

- Категория `music`, статусы (`src/stores/records.store.js`):
  `listening_now`, `on_repeat`, `plan_to_listen`, `listened_all`, `dropped`.
- Поля записи: `title`, `label` (статус), `score` (0–5 с шагом 0.5), `liked`,
  `season`/`episode` для музыки не используются.
- Запись — трек или альбом: placeholder добавления говорит «Добавить трек или альбом…»,
  но поиск идёт через iTunes `entity=musicTrack`, то есть подсказки возвращают треки.
- Формат `title`, который даёт поиск iTunes (`api/src/services/external.service.js`):
  `Track - Artist (Year)`. Для книг/музыки это `Title - Creator (Year)`.

### Нативный экспорт и импорт Listify

- `exportCollection` (`src/stores/records.store.js`) экспортирует все 7 категорий, включая
  `music`, в JSON или CSV. CSV-колонки: `Type, Title, Score, Status, Liked, Season, Episode, CreatedAt`.
- `POST /api/import` принимает JSON с массивом `music` и `customLists`. Импорт **добавляет**
  записи и пропускает совпадения по `title` без учёта регистра; существующие записи не
  удаляются (комментарий в роуте про «wipes» устарел). Нативный JSON/CSV — рабочий способ
  перенести музыку между аккаунтами Listify.
- Экспорт Listify содержит только данные Listify: статус, оценку, лайк, название и даты.
  Внешних ID, ссылок на Spotify/Apple Music и обложек там нет; выгрузить коллекцию Listify
  обратно в Spotify или другой сервис нельзя.

### Внешний импорт сейчас

- В `/settings/import` поддерживаются игры, фильмы, аниме/манга, книги. Музыки в
  `IMPORT_CATEGORIES` и `EXTERNAL_SOURCES` нет.
- Архитектура уже готова к добавлению: `POST /api/import/{source}/preview` →
  нормализованный предпросмотр → `POST /api/import/external/commit`. Лимит —
  10 000 записей, файл до 10 МБ, дедуп точный по нормализованному `title` внутри категории.
- Для `music` в commit нужно разрешить статусы
  `listening_now`, `on_repeat`, `plan_to_listen`, `listened_all`, `dropped`.
- Зависимости для парсинга уже есть: `papaparse`, `fflate`, `fast-xml-parser`.
- OAuth, пользовательские API-ключи и внешние ID в схеме БД не хранятся: предпочтительны
  файл из настроек сервиса или публичный профиль/username.

## 2. Критерии оценки

1. **Официальный путь**: экспорт из настроек/приватности сервиса или документированный API
   без скрейпинга и приватных токенов.
2. **Доступ**: файл (предпочтительно) или публичный username/API; OAuth и серверные ключи —
   отдельный уровень сложности.
3. **Маппинг в Listify**: статус → `label`, оценка → `score` 0–5 с шагом 0.5,
   явное избранное → `liked`, название → `title`, совместимый с поиском Listify.
4. **Стабильность формата**: нужны фикстуры с реальных выгрузок.
5. **Бесплатность, задержки, лимиты**: асинхронная выдача по почте и большие архивы
   допустимы, но должны быть понятны в инструкции.

## 3. Ландшафт сервисов

### 3.1. Стриминговые библиотеки

| Сервис | Что хранит | Официальная выгрузка | Формат | Пригодность |
|---|---|---|---|---|
| **Spotify** | Сохранённые треки, альбомы, артисты, плейлисты, история | Account Privacy → Download your data → Account data (JSON ZIP); либо Web API OAuth (`user-library-read`) | `YourLibrary.json`: `tracks[{track, artist, album, uri}]`, `albums`, `artists`; плейлисты в `Playlist*.json`; история в `StreamingHistory*.json` | Высокая (треки) |
| **Apple Music** | Медиатека, плейлисты, оценки, Loved | Music на Mac → File → Library → Export Library (XML); privacy.apple.com → Apple Media Services (история, CSV) | XML plist: `Name`, `Artist`, `Album`, `Year`, `Rating` 0–100, `Loved`, плейлисты | Средняя/высокая (только Mac) |
| **YouTube Music** | Сохранённые треки, плейлисты, загрузки | Google Takeout → YouTube and YouTube Music → `music (library and uploads)` | `music library songs.csv`: `Video ID, Song Title, Album Title, Artist Name 1…`; плейлисты — только Video ID + дата | Средняя/высокая |
| **Deezer** | Избранные треки/альбомы/артисты, плейлисты, история | Private information → Personal Data → Request my data | `.xlsx` (иногда ZIP), формат не документирован; до 7 дней, ссылка 30 дней | Низкая/средняя |
| **Tidal** | Избранные треки/альбомы/артисты, плейлисты | Встроенного экспорта нет; OAuth API Tidal или сторонние сервисы | API/CSV у сторонних инструментов | Низкая (нужен OAuth/проверка доступа к API) |
| **SoundCloud** | Лайки, плейлисты, загрузки | Встроенного экспорта нет; API приложения/сторонние экспортёры | JSON/CSV у сторонних инструментов | Низкая |
| **Yandex Music** | Избранное, плейлисты, волна, история | Официального экспорта в настройках нет; только неофициальные скрипты с токеном | CSV/JSON/плейлисты от сторонних утилит | Не брать как официальный источник |
| **VK Music** | Аудиозаписи, сохранённые альбомы/плейлисты | Официального экспорта нет; внутренний API/токены; есть только импорт из других сервисов | — | Не брать как официальный источник |
| **Bandcamp** | Коллекция, вишлист, покупки | Официального экспорта коллекции/вишлиста нет; письма о покупках и сторонние скрипты | — | Не брать |

### 3.2. Оценки и трекеры предпочтений

| Сервис | Что хранит | Официальная выгрузка | Поля | Пригодность |
|---|---|---|---|---|
| **RateYourMusic** | Оценки альбомов, ревью, коллекция | Профиль → внизу «Export your data» / «Export with reviews» (CSV); API нет | `Title`, `First Name`, `Last Name`, `Release_Date`, `Rating` 1–10 (полу-звёзды ×2), `Ownership`, `Media Type`, `Review`, `RYM Album` | Высокая (оценки альбомов) |
| **Album of the Year** | Оценки альбомов 0–100, ревью, списки | Settings → Export Ratings (CSV), появился в апреле 2026; API нет | Точные колонки нужно зафиксировать на реальном файле; шкала 0–100 | Средняя/высокая |
| **Discogs** | Коллекция релизов, wantlist, оценки 0–5, заметки, состояние | Collection/Wantlist → Export → Request Data Export (CSV, приходит уведомление); API с токеном | `Artist`, `Title`, `Released`, `Rating` 0–5, `release_id`, `CollectionFolder`, `Notes`, условия | Высокая (коллекционеры, альбомы) |
| **Record Club** | Оценки, ревью, diary, списки, queue | Settings → Import/Export: ZIP с CSV (listens, ratings, reviews, diary, lists, follows), у записей есть MusicBrainz ID | CSV в ZIP, поля нужно проверить фикстурой | Средняя (новый сервис, растущая аудитория) |
| **Musicboard** | Оценки 0.5–5, ревью, списки, Listen Later | Официального экспорта никогда не было; в 2026 сервис переживал длительные простои, сторонние скрейперы | CSV/JSON от сторонних инструментов | Не брать как официальный источник |
| **Rate.fm / Sleeves** | Оценки альбомов, diary, списки | Молодые сервисы; у Sleeves заявлен CSV diary в настройках; у Rate.fm импорт Musicboard | Форматы не стабилизированы | Точечно позже, после фикстур |

### 3.3. Скрабблинг, прослушивания и открытые каталоги

| Сервис | Что хранит | Официальная выгрузка | Поля | Пригодность |
|---|---|---|---|---|
| **Last.fm** | Scrobbles, loved tracks, топы | Встроенного экспорта нет. С 1 декабря 2026 читающие методы API (`user.getRecentTracks`, `user.getLovedTracks` и др.) и создание новых API-ключей требуют Pro; скробблинг остаётся бесплатным. Сторонние экспортёры — неофициальные | Артист, трек, альбом, время; loved без оценки | Низкая/не брать в первую очередь |
| **ListenBrainz** | История прослушиваний, feedback (love/hate), pinned | Settings → Export data или API экспорта (асинхронный ZIP): `listens/<year>/<month>.jsonl`, `feedback.jsonl`, `pinned_recording.jsonl`, `user.json` | `track_name`, `artist_name`, `release_name`, MBID/ISRC; feedback score 1 = loved, −1 = hated | Средняя/низкая (огромные архивы) |
| **MusicBrainz** | Коллекции релизов/записей, рейтинги/теги редактора | Пользовательского файла экспорта нет; Collections API по `editor` (публичные коллекции без авторизации, приватные — с авторизацией) | MBID, название релиза, артист, дата; коллекции без статусов прослушивания | Низкая/средняя (источник альбомов) |

### 3.4. Самостоятельно размещённые музыкальные серверы

| Сервис | API | Что можно забрать | Ограничения |
|---|---|---|---|
| **Navidrome / Subsonic / OpenSubsonic** | `getStarred2`, `getPlaylists`, `getPlaylist`, `setRating` | Избранные треки/альбомы, плейлисты, оценки | Нужны URL сервера и логин/пароль или токен; бэкенд Listify ходит на произвольный URL — риск SSRF, нужна отдельная защита |
| **Jellyfin** | REST API + API key | Избранное, плейлисты | Токен/ключ пользователя, URL сервера |
| **Plex** | Plex API + token (OAuth PIN) | Библиотека, плейлисты | OAuth-инфраструктура и токен |
| **Koel** | REST API + JWT/OpenSubsonic | Избранные треки, плейлисты, оценки | Логин, URL сервера |
| **Funkwhale** | OAuth API | Favorites, tracks, playlists, listenings | OAuth и URL инстанса |

Это не облачные сервисы, а отдельный сценарий «мой музыкальный сервер». Для v1 музыкального
импорта они не приоритетны: дают в основном favorites/плейлисты без статусов и требуют
хранения/ввода учётных данных и защиты от SSRF.

### 3.5. Трансферные сервисы

Soundiiz, TuneMyMusic, FreeYourMusic, MusConv умеют выгружать плейлисты и избранное из
Spotify/Apple/YouTube/Tidal/Deezer/VK/Яндекса в CSV/TXT/JSON. Это обходной путь для
пользователей, а не источник для интеграции: бесплатные тарифы ограничены (200–500 треков,
один плейлист), часть форматов только на платном тарифе, данные идут через сторонний сервис.
В инструкциях можно упомянуть как «если у сервиса нет своего экспорта», но строить импорт
на них не стоит.

## 4. Маппинг в модель Listify

| Источник | Запись | `label` | `score` | `liked` | `title` |
|---|---|---|---|---|---|
| Spotify `YourLibrary.tracks` | трек | `on_repeat` (или `listened_all` — продуктовое решение) | 0 | `false` или `true` для сохранённых (решить) | `Track - Artist`, без года (в файле года нет) |
| Spotify Web API OAuth `/me/tracks` | трек | то же | 0 | то же | `Track - Artist (год из album.release_date)` |
| Apple `Library.xml` | трек | `listened_all` (или `on_repeat` для Loved/высокой оценки) | `Rating / 20` (0–5, шаг 0.5; 100 → 5) | `Loved === true` | `Name - Artist (Year)` |
| YouTube Music `music library songs.csv` | трек | `on_repeat` (сохранённые в медиатеке) | 0 | решить: сохранённые = `liked`? | `Song Title - Artist Name 1[, …]`, без года |
| RateYourMusic CSV | альбом | `listened_all` | `Rating / 2` (1–10 → 0.5–5) | `false` | `Title - First Last (Year)` |
| Album of the Year CSV | альбом | `listened_all` | `Rating / 20` с округлением до 0.5 (0–100 → 0–5) | `false` | `Title - Artist (Year)`, сверить колонки |
| Discogs Collection | альбом/релиз | `listened_all` | `Rating` 0–5 напрямую | `false` | `Title - Artist (Year)` |
| Discogs Wantlist | альбом/релиз | `plan_to_listen` | 0 | `false` | `Title - Artist (Year)` |
| ListenBrainz feedback + listens | трек | `on_repeat` для loved, иначе `listened_all` | 0 | `true` для score 1, `false` для −1 | `track_name - artist_name`, без года |
| MusicBrainz collection | релиз | `listened_all` | 0 | `false` | `Title - Artist (Year)` |

Общие правила:

- `score` в БД уже поддерживает шаг 0.5; конвертация из 10/100-балльных шкал должна
  округляться до 0.5, а не обрезаться.
- `liked` ставить только из явного сигнала (Loved, сохранённые треки, ListenBrainz love).
  Высокая оценка сама по себе лайк не создаёт.
- Плейлисты в v1 не превращать в записи `music`; при желании это отдельный сценарий для
  `customLists`, но он требует решения по сопоставлению и не входит в текущий внешний импорт.
- Названия без года (Spotify Account data, YouTube Music) не совпадут с ручными записями
  вида `Track - Artist (Year)` при дедупе. Это то же ограничение, что у Steam; альтернатива —
  OAuth-обогащение годом через API, но это отдельный уровень сложности.
- Альбомные источники (RYM, AOTY, Discogs, MusicBrainz) дают `Album - Artist (Year)`, а не
  трек. Listify допускает альбомы в `music`, но iTunes-подсказки и дедуп с треками могут
  не совпадать; решение «принимаем альбомы как записи» нужно зафиксировать до реализации.

## 5. Приоритеты

### Волна 1 — файлы без OAuth, высокая отдача

1. **Spotify** (`music`, Account data ZIP / `YourLibrary.json`) — максимальная аудитория,
   трековая модель совпадает с Listify, простой JSON и уже есть `fflate`. Ограничения:
   нет года и оценок; решить маппинг сохранённых треков в `on_repeat`/`liked`.
2. **RateYourMusic** (`music`, CSV) — самая точная шкала предпочтений: 1–10 с полу-звёздами
   делится на 2 и даёт родные 0–5 с шагом 0.5. Нет OAuth, формат давно стабилен. Ограничения:
   это оценки альбомов, а не история прослушиваний; want-to-listen в экспорт не входит.
3. **Discogs** (`music`, Collection + Wantlist CSV) — явные коллекция и вишлист, рейтинг
   0–5 напрямую, год и артист есть. Подходит коллекционерам. Ограничения: два файла,
   асинхронная выдача, альбомная модель, несколько копий одного релиза дедуплицируются.
4. **YouTube Music** (`music`, Google Takeout CSV) — большая и русскоязычная аудитория,
   простой CSV с сохранёнными треками. Ограничения: нет года, плейлисты только по Video ID,
   имена файлов и колонок локализованы под язык аккаунта, число колонок `Artist Name N`
   зависит от трека с максимумом артистов.

### Волна 2 — богаче поля, но выше трение

5. **Apple Music** (`music`, `Library.xml` с Mac) — есть год, рейтинг 0–100 и `Loved`;
   маппинг самый полный. Минусы: только macOS для официального XML, большой plist-XML,
   его нужно парсить отдельно и проверять лимит 10 МБ.
6. **Album of the Year** (`music`, CSV) — оценки 0–100, экспорт появился в апреле 2026;
   нужна фикстура и проверка колонок/локализации. Близко по смыслу к RYM.
7. **Record Club** (`music`, ZIP CSV с MusicBrainz ID) — современный трекер с официальным
   экспортом listens/ratings/reviews; аудитория меньше, формат новый, нужна проверка.
8. **ListenBrainz** (`music`, ZIP JSONL) — официальный экспорт listens + feedback; loved
   даёт явный `liked`. Минусы: история огромная (десятки тысяч строк), дедуп в уникальные
   треки, нет года и оценок; лимит 10 000 записей придётся обрабатывать явно.
9. **MusicBrainz Collections** (`music`, API по username) — публичные коллекции релизов по
   username, как Steam/AniList; без оценок и статусов, только «есть в коллекции».

### Волна 3 — нишевые или неудобные

10. **Deezer** (`music`, GDPR `.xlsx`) — есть избранное и история, но выдача до 7 дней,
    формат не документирован, нужен `xlsx`-парсер и ссылка живёт 30 дней.
11. **Самостоятельные серверы** (Navidrome/OpenSubsonic, Koel, Funkwhale, Jellyfin, Plex) —
    favorites и плейлисты по API, но нужны URL сервера и учётные данные, защита от SSRF.
    Отдельный сценарий, не в одной волне с облачными файлами.
12. **Spotify Web API OAuth** — не отдельный источник, а обогащение поверх Spotify Account
    data: год релиза, альбомы, плейлисты. Требует OAuth, клиентского секрета и хранения
    токенов, которых сейчас в архитектуре нет.

### Не брать как официальные источники

- **Last.fm** — нет штатного экспорта; читающий API с 1 декабря 2026 требует Pro, включая
  создание новых ключей; сторонние CSV-экспортёры неофициальные. Можно принять только
  пользовательский файл от стороннего экспортёра как «CSV неизвестного формата», но это не
  первый кандидат.
- **Yandex Music, VK Music** — нет официального экспорта библиотеки; только неофициальные
  API-токены и скрипты. Отдельно проверить, не появится ли выгрузка в рамках GDPR-запросов;
  на 2026-12-25 в настройках её нет.
- **Musicboard** — официального экспорта нет, сервис нестабилен в 2026, только скрейпинг.
- **SoundCloud, Bandcamp, Tidal** — нет пользовательского экспорта библиотеки; Tidal
  возможен только через OAuth API или сторонние сервисы, SoundCloud/Bandcamp — через
  неофициальные API/скрипты.
- **Apple privacy.apple.com** — даёт `Apple Music Play Activity.csv` (история проигрываний),
  а не сохранённую медиатеку с оценками; полезно только как история, аналог ListenBrainz.
- **Трансферные сервисы** (Soundiiz, TuneMyMusic, FreeYourMusic, MusConv) — не источники
  данных, а сторонние посредники с платными лимитами.

## 6. Технические последствия для Listify

1. **Категория `music` в UI**: добавить в `IMPORT_CATEGORIES`, `IMPORT_CATEGORY_ICONS`,
   `IMPORT_SOURCES` и i18n (8 локалей); на бэкенде — `music` в `EXTERNAL_SOURCES` с пятью
   статусами и нормализацией `score` до шага 0.5.
2. **Парсеры**: для CSV — `papaparse` (BOM, заголовки по названиям, локализованные колонки),
   для ZIP — `fflate` с лимитами распакованного объёма, для JSON — `JSON.parse`, для
   Apple XML — `fast-xml-parser` (учесть структуру plist `dict/array/key`, а не плоский XML).
3. **Лимиты**: 10 000 записей и 10 МБ файла. Spotify-библиотеки и Apple XML могут быть
   больше; ListenBrainz — на порядки больше. Нужно заранее решить: отклонять с понятной
   ошибкой, обрезать с предупреждением или поднимать лимит тела/делать потоковый разбор.
4. **Дедуп и формат названий**: точное совпадение по нормализованному `title` внутри
   `music`. Для источников без года (Spotify Account data, YouTube Music) совпадения с
   ручными записями `Track - Artist (Year)` не будет; для альбомных источников — отдельное
   решение о модели «альбом как запись».
5. **Продуктовые решения до кода**:
   - что считать записью в `music`: трек, альбом или оба варианта;
   - статус по умолчанию для сохранённых треков: `on_repeat` или `listened_all`;
   - `liked` для сохранённых треков/медиатеки: явный лайк или не выдумывать;
   - что делать с плейлистами (игнорировать в v1 или отдельный сценарий custom lists);
   - как поступать с несколькими копиями релиза в Discogs и несколькими артистами в YouTube.
6. **Инструкции**: для Spotify — Privacy → Download your data (Account data, не Extended
   streaming history); для RYM — профиль → Export your data; для Discogs — два отдельных
   экспорта Collection и Wantlist; для YouTube — Takeout только с `YouTube and YouTube Music`
   → `music (library and uploads)`; для Apple — только Mac и File → Library → Export Library.

## 7. Проверенные источники (на 2026-12-25)

- Spotify: `support.spotify.com/us/article/understanding-my-data`, `developer.spotify.com`
  (`/me/tracks`, `release_date`, scope `user-library-read`).
- Apple Music: `support.apple.com/guide/music` (Export Library), `privacy.apple.com`
  (Apple Media Services), описание полей iTunes XML (`Rating` 0–100, `Loved`).
- YouTube Music: `takeout.google.com`, Google Data Portability schema, примеры
  `music library songs.csv`.
- RateYourMusic: профиль → Export your data / Export with reviews, описание CSV
  (`Rating` 1–10, `Release_Date`, `First Name`/`Last Name`), FAQ про отсутствие API.
- Album of the Year: `albumoftheyear.org/changelog` (Export Ratings, апрель 2026),
  `albumoftheyear.org/account/edit.php`.
- Discogs: `support.discogs.com` (Collection/Wantlist export), примеры CSV-колонок.
- Record Club: `record.club/blog/import-export`, `record.club/help/export`,
  `record.club/changelog` (импорт RYM/AOTY/Discogs, экспорт ZIP CSV с MusicBrainz ID).
- ListenBrainz: `listenbrainz.readthedocs.io/en/latest/users/api/export.html`,
  `users/feedback-json.html`; релиз API экспорта v-2026-09-24.0.
- MusicBrainz: `musicbrainz.org/doc/MusicBrainz_API` (collections), `doc/Collections`.
- Last.fm: `last.fm/api` и обсуждения изменений API/Pro с 1 декабря 2026, отсутствие
  штатного экспорта.
- Deezer: `support.deezer.com` (Request your data, 7 дней/30 дней), описания `.xlsx`.
- Tidal, SoundCloud, Bandcamp, Yandex Music, VK Music, Musicboard: официальные страницы и
  обсуждения отсутствия пользовательского экспорта; сторонние скрипты/экспортёры.
- Самостоятельные серверы: `navidrome.org/docs/developers/subsonic-api`,
  `api-docs.koel.dev`, `docs.funkwhale.audio`, Jellyfin/Plex API.
