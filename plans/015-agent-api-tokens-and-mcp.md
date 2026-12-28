# 015 — Подключение MCP-агентов пользователей через OAuth 2.1

- **Статус**: READY — готово к реализации в следующей сессии
- **Область**: `api/src/**`, `api/drizzle/**`, `api/package.json`, `api/.env.example`, `src/views/OAuthConsentView.vue`, `src/views/SettingsPage.vue`, `src/features/agent/**`, `src/features/oauth/**`, `src/features/auth/redirect.js`, `src/features/settings/components/SettingsMcpSection.vue`, `src/router/**`, `src/views/auth/LoginView.vue`, `src/views/auth/RegisterView.vue`, `src/views/auth/OAuthCallbackView.vue`, `src/stores/auth.store.js`, `src/i18n/locales/*.json`, `README.md`, `README.ru.md`
- **Схема БД**: новые таблицы OAuth (`oauth_clients`, `oauth_authorization_requests`, `oauth_authorization_codes`, `oauth_grants`, `oauth_access_tokens`, `oauth_refresh_tokens`); существующие таблицы не менять
- **Зависит от**: существующей страницы `/settings` (уже реализована; новая под-страница добавляется в её навигацию). Отдельных планов-зависимостей нет.
- **Затрагивает**: `api/src/app.js`, `api/src/db/schema.js`, `api/src/routes/records.js`, `api/src/services/activity.service.js`

## Цель

Пользователь Listify заходит в кабинет, открывает `Настройки → MCP`, копирует URL MCP-эндпоинта
`https://<api-host>/mcp` и добавляет его в Claude (или другой MCP-клиент). Клиент сам проводит
OAuth 2.1: открывает страницу входа Listify, показывает экран согласия, получает токен,
привязанный к этому MCP-эндпоинту и этому пользователю. Агент читает, создаёт, изменяет и
удаляет записи его коллекции. В `Настройки → MCP` пользователь видит подключённые клиенты и
может отозвать доступ.

Это продуктовый сценарий для всех пользователей, а не локальный stdio-сервер. Поэтому основа —
удалённый MCP по Streamable HTTP и полноценный OAuth 2.1 по спецификации MCP 2026-07-28.

## Non-goals (v1)

- Не делаем локальный stdio-сервер и статические API-токены. Они могут понадобиться позже для
  CLI-агентов без OAuth, но не входят в эту версию.
- Не делаем MCP-инструменты для кастомных списков, активностей, настроек, импорта/экспорта и
  управления токенами. Только записи (`records`), статистика и внешний поиск.
- Не делаем отдельную страницу `/agent`; страница живёт как под-раздел `/settings/mcp`.
- Не поддерживаем confidential-клиентов с `client_secret`; v1 — публичные клиенты
  (`token_endpoint_auth_method: "none"`) с PKCE S256. Это покрывает Claude, Cursor, VS Code,
  Claude Code, OpenCode.
- Не делаем отдельный scope `delete`: удаление входит в `write`.
- Не поддерживаем enterprise-managed authorization (ID-JAG) и делегирование между аккаунтами.

## Принятые решения

| # | Решение |
|---|---|
| D1 | MCP-эндпоинт живёт в существующем Fastify-приложении API на `POST /mcp` (Streamable HTTP, stateless, спецификация 2026-07-28 с обратной совместимостью через SDK). Отдельный сервис не поднимаем. |
| D2 | Канонический ресурс MCP: `${API_PUBLIC_URL}/mcp`. Issuer Authorization Server: `${API_PUBLIC_URL}`. URL фронтенда для экрана согласия: `FRONTEND_URL`. Все три задаются env; в dev это `http://localhost:3001` и `http://localhost:5173`. `API_PUBLIC_URL` нормализуется без завершающего `/`; в production требуется `https`. |
| D3 | Listify API одновременно MCP resource server и OAuth 2.1 authorization server. Access- и refresh-токены непрозрачные (`lfy_oat_…`, `lfy_rt_…`), в БД только sha256-хеши. Валидация access-токена — поиск по хешу в `oauth_access_tokens` с проверкой срока, ресурса, scopes и отзыва grant. Непрозрачные токены дают мгновенный отзыв и не требуют ключей JWT для MCP. |
| D4 | Scopes: `read` и `write` (`write` включает удаление). `scope` в authorize парсится по пробелам и дедуплицируется: допустимы только `read` и `read write`, пустой/отсутствующий `scope` = `read`, `write` без `read` отклоняется. Каждый инструмент MCP проверяет scope; при нехватке возвращает понятную ошибку с инструкцией переподключить коннектор с правом записи. |
| D5 | Регистрация клиентов: CIMD (Client ID Metadata Documents) как основной путь и Dynamic Client Registration (RFC 7591) как fallback для Cursor и старых клиентов. CIMD — только HTTPS URL с path; сервер скачивает документ с SSRF-защитой, проверяет `client_id === URL` и `redirect_uris` (только `https` или loopback `http://localhost`/`127.0.0.1`/`[::1]`, без fragment). |
| D6 | Выдача grant: authorization code + PKCE S256 (plain запрещён), срок кода 5 минут, одноразовый. Redirect URI сверяется точно со списком клиента, допустимы только `https` и loopback `http` без fragment; `javascript:`, `data:` и прочие схемы отклоняются до редиректа. Параметр `resource` (RFC 8707) обязателен и должен совпадать с `${API_PUBLIC_URL}/mcp`; access-токен привязан к этому ресурсу. В ответе авторизации возвращается `iss` (RFC 9207), в discovery — `authorization_response_iss_parameter_supported: true`. |
| D7 | Access-токен живёт 1 час; refresh-токен 30 дней, одноразовый, ротация при каждом обновлении, при повторном использовании старый токен и весь grant отзываются. Отзыв grant в UI удаляет/помечает все его access- и refresh-токены, доступ пропадает сразу. |
| D8 | Экран согласия — Vue-страница `/oauth/consent` в кабинете. `/api/oauth/authorize` валидирует запрос, сохраняет его в `oauth_authorization_requests` и редиректит браузер на `FRONTEND_URL/#/oauth/consent?request_id=…`. Страница требует входа; после входа через `LoginView` пользователь возвращается на consent. Согласие подтверждается JWT-запросом к API; API возвращает финальный redirect URL с `code` и `state`. |
| D9 | Discovery: `GET /.well-known/oauth-protected-resource` и `GET /.well-known/oauth-protected-resource/mcp` отдают RFC 9728; `GET /.well-known/oauth-authorization-server` — RFC 8414. На 401 MCP отвечает `WWW-Authenticate: Bearer resource_metadata="…", scope="read"`. Эти эндпоинты публичные и отдают CORS-заголовки для любого origin (см. D15). |
| D10 | Рефакторинг: логику CRUD записей и логирование активностей вынести из `api/src/routes/records.js` в `api/src/services/records.service.js`; и REST-роуты, и MCP-инструменты вызывают сервис. Контракт существующих REST-ответов не менять. |
| D11 | MCP-инструменты v1: `list_records`, `get_record`, `search_records`, `get_collection_stats`, `search_external`, `create_record`, `update_record`, `delete_record`. Инструменты работают в процессе API с `db` и сервисами, без HTTP-проксирования. |
| D12 | `delete_record` требует точный UUID, читает запись, удаляет и возвращает удалённую. Массовое удаление (`DELETE /api/records`) в MCP не оборачиваем. Аннотации: чтение `readOnlyHint: true`, удаление `destructiveHint: true`. |
| D13 | Страница MCP — под-страница настроек `/settings/mcp` (name `SettingsMcp`, компонент `SettingsMcpSection.vue` в существующем `/settings` layout). В v1 показывает URL MCP-эндпоинта, инструкцию для Claude/Cursor/OpenCode и список подключённых клиентов (connected apps) с отзывом. Создание статических токенов на странице не делаем. Отдельной страницы `/agent` и новой ссылки в `LyHeaderProfile` нет: вход в настройки уже есть в меню и профиле. |
| D14 | SDK: актуальный `@modelcontextprotocol/server` + Fastify/Node-адаптер из семейства `@modelcontextprotocol/*`, zod v4. Перед реализацией сверить точные имена пакетов и API через Context7 (`/websites/modelcontextprotocol_io_specification_2026-07-28` и `/modelcontextprotocol/modelcontextprotocol`): `createMcpHandler`, адаптер Fastify, `requireBearerAuth`, `AuthInfo`, регистрация handler. |
| D15 | Публичный CORS для MCP: MCP-эндпоинт и публичные OAuth/discovery-эндпоинты не полагаются на cookie и работают с `Authorization: Bearer`. Для них отдельный CORS без `credentials`: по умолчанию `Access-Control-Allow-Origin: *` (`MCP_ALLOWED_ORIGINS=*`), методы `GET, POST, DELETE, OPTIONS`, разрешённые заголовки `Authorization, Content-Type, Accept, MCP-Protocol-Version, MCP-Session-Id, Last-Event-ID`, экспортируемые `WWW-Authenticate, MCP-Protocol-Version, MCP-Session-Id`, preflight-кэш 10 минут. Ошибки 401/403/`WWW-Authenticate` тоже получают CORS-заголовки. Если `MCP_ALLOWED_ORIGINS` задан списком, `Origin` вне списка получает 403, а запросы без `Origin` (server-to-server) разрешены. Кабинетные `/api/oauth/consent*`, `/api/oauth/grants*` и остальной API остаются на текущем CORS с `FRONTEND_ORIGINS` и `credentials: true`; глобальный CORS не расширяем. |
| D16 | Возврат после входа: guard сохраняет исходный внутренний путь пользователя в `?redirect=`, а после входа/регистрации/Google возвращает туда. Принимаются только внутренние пути приложения (начинаются с `/`, не `//`, без схемы и без auth-маршрутов); внешние redirect игнорируются. Для Google-входа target переживает редирект через `sessionStorage`. |

## Архитектура

### Поток подключения

```
1. Пользователь: Настройки → MCP (/settings/mcp) → копирует URL https://api.example.com/mcp
2. В Claude: Add custom connector → URL → OAuth
3. Claude: POST /mcp без токена → 401 + WWW-Authenticate resource_metadata=…
4. Claude: GET /.well-known/oauth-protected-resource → authorization_servers=[API_PUBLIC_URL]
5. Claude: GET /.well-known/oauth-authorization-server → authorize/token/register/revoke
6. Claude: регистрация CIMD (client_id = HTTPS URL) или POST /api/oauth/register (DCR)
7. Браузер: GET /api/oauth/authorize?response_type=code&client_id=…&redirect_uri=…
   &code_challenge=…&code_challenge_method=S256&resource=…&scope=read write&state=…
   → API сохраняет request_id → редирект на FRONTEND_URL/#/oauth/consent?request_id=…
8. Фронтенд: не залогинен → /login?redirect=/oauth/consent?request_id=…
   После логина/регистрации/Google → возврат на consent: имя клиента, scopes,
   кнопки «Разрешить» / «Отклонить»
9. POST /api/oauth/consent/:requestId (JWT) → code + state → редирект на redirect_uri клиента
10. Claude (server-to-server): POST /api/oauth/token (form-urlencoded, code + code_verifier)
    → access_token 1h + refresh_token 30d
11. Claude: POST /mcp с Authorization: Bearer lfy_oat_… → инструменты работают от userId
12. Пользователь: /settings/mcp → «Подключённые агенты» → «Отозвать» → доступ пропал сразу
```

### Возврат на исходную страницу после входа

Файл `src/features/auth/redirect.js` — единый helper для всего фронта:

- `sanitizeRedirect(raw, fallback = '/')`: принимает только строку, начинающуюся с одиночного `/`;
  отклоняет `//`, `\`, `http:`, `https:`, `javascript:`, `data:`, пустые/слишком длинные значения
  и auth-маршруты (`/login`, `/register`, `/auth/google/callback`), иначе возвращает `fallback`.
- `rememberRedirect(raw)` / `peekRedirect()` / `consumeRedirect()` — работа с `sessionStorage`
  (`listify_auth_redirect`). Нужны для Google-флоу, где query не переживает внешний редирект.
  Перед использованием значение всегда прогоняется через `sanitizeRedirect`.

Поведение:

- `router.beforeEach`: если маршрут требует auth, а пользователя нет, отправлять на
  `{ name: 'Login', query: { redirect: to.fullPath } }` вместо `next('/login')`.
- `LoginView.vue`: вычисляет target из `route.query.redirect` или сохранённого sessionStorage
  значения; после успешного входа делает `router.replace(target)` вместо `router.push('/')`.
  Ссылка «Регистрация» передаёт `redirect` дальше в query. `oauthError` больше не затирает
  `redirect`.
- `RegisterView.vue`: успешная регистрация возвращает на target из query/sessionStorage (по
  умолчанию `/`); ссылка «Войти» сохраняет `redirect`.
- Google-вход: `handleGoogleLogin()` перед уходом на `${API}/auth/google` сохраняет target в
  sessionStorage. `OAuthCallbackView.vue` после `exchangeGoogleCode` забирает target и делает
  `router.replace(target)`; при ошибке возвращает на `/login` с сохранённым `redirect`.
- Для `/oauth/consent?request_id=…` это работает автоматически: `fullPath` попадает в
  `redirect`, после входа пользователь возвращается на consent с тем же `request_id`.
- Если пользователь уже авторизован и открывает `/login` или `/register` с `redirect`,
  guard отправляет его сразу на безопасный target (иначе на `/`).

### Схема БД

Добавить в `api/src/db/schema.js` (имена колонок snake_case, типы drizzle):

**oauth_clients**
- `id` uuid pk, `clientId` varchar(500) unique not null (HTTPS URL для CIMD или `lfy_client_…` для DCR)
- `name` varchar(200) not null
- `redirectUris` jsonb not null (массив строк)
- `source` varchar(10) not null (`cimd` | `dcr`)
- `metadata` jsonb not null default `{}` (исходный документ CIMD / запрос DCR)
- `createdAt`, `updatedAt`, `lastSeenAt` timestamps

**oauth_authorization_requests**
- `id` uuid pk, `requestId` varchar(64) unique not null (случайный токен для ссылки consent)
- `clientId`, `redirectUri`, `state` varchar nullable, `scopes` varchar(50), `resource` varchar(500)
- `codeChallenge` varchar(200) not null, `codeChallengeMethod` varchar(10) not null default `S256`
- `status` varchar(10) not null default `pending` (`pending|approved|denied|expired`)
- `userId` uuid nullable references users
- `expiresAt` timestamp not null (10 минут), `createdAt`

**oauth_authorization_codes**
- `id` uuid pk, `codeHash` varchar(64) unique not null
- `clientId`, `userId` references users onDelete cascade, `redirectUri`, `scopes`, `resource`
- `codeChallenge`, `expiresAt` (5 минут), `consumedAt` nullable, `createdAt`

**oauth_grants** — одно подключение клиента к пользователю
- `id` uuid pk, `userId` uuid not null references users onDelete cascade
- `clientId` varchar(500) not null, `scopes` varchar(50) not null, `resource` varchar(500) not null
- `createdAt`, `lastUsedAt`, `revokedAt` nullable
- уникальный индекс `(userId, clientId, resource)` по активным: partial unique index
  `WHERE revoked_at IS NULL` (drizzle `.where(sql\`...\`)`)

**oauth_access_tokens**
- `id` uuid pk, `tokenHash` varchar(64) unique not null, `prefix` varchar(24) not null
- `grantId` uuid not null references oauth_grants onDelete cascade
- `userId`, `clientId`, `scopes`, `resource`, `expiresAt` (1 час), `lastUsedAt`, `revokedAt`, `createdAt`

**oauth_refresh_tokens**
- `id` uuid pk, `tokenHash` varchar(64) unique not null
- `grantId` references oauth_grants onDelete cascade, `userId`, `clientId`, `scopes`, `resource`
- `familyId` uuid not null (для reuse detection), `parentId` uuid nullable
- `expiresAt` (30 дней), `rotatedAt` nullable, `revokedAt` nullable, `createdAt`

Индексы: по `userId` у grants/tokens, по `tokenHash` unique, по `expiresAt` для будущей очистки.
Миграция: `cd api && npm run db:generate && npm run db:migrate`, SQL и meta коммитить.
Существующую таблицу `oauth_codes` (обмен Google-кода на JWT) не трогать и не путать с новыми
таблицами.

### OAuth endpoints (API)

Настройки из env (добавить в `api/.env.example` и проверять при старте в production):
`API_PUBLIC_URL` (например `https://listify-me.up.railway.app`), `FRONTEND_URL` (например
`https://listify-me.up.railway.app` или отдельный домен кабинета), `MCP_ALLOWED_ORIGINS`
(см. D15). В dev defaults: `http://localhost:3001` и `http://localhost:5173`; `MCP_ALLOWED_ORIGINS`
по умолчанию `*`. В production при старте делать fail-fast: `API_PUBLIC_URL` обязателен, должен
быть `https` без завершающего `/` (нормализовать); отсутствие или неверный формат — ошибка старта
с понятным текстом. Привести `PORT` в `api/.env.example` к `3001` (сейчас там `3000`),
чтобы пример совпадал с dev и `API_PUBLIC_URL`.

Discovery (без префикса `/api`, на корне API; публичные CORS-заголовки по D15):
- `GET /.well-known/oauth-protected-resource` и `GET /.well-known/oauth-protected-resource/mcp`:
  ```json
  {
    "resource": "https://api.example.com/mcp",
    "authorization_servers": ["https://api.example.com"],
    "scopes_supported": ["read", "write"],
    "bearer_methods_supported": ["header"]
  }
  ```
- `GET /.well-known/oauth-authorization-server`:
  ```json
  {
    "issuer": "https://api.example.com",
    "authorization_endpoint": "https://api.example.com/api/oauth/authorize",
    "token_endpoint": "https://api.example.com/api/oauth/token",
    "registration_endpoint": "https://api.example.com/api/oauth/register",
    "revocation_endpoint": "https://api.example.com/api/oauth/revoke",
    "response_types_supported": ["code"],
    "grant_types_supported": ["authorization_code", "refresh_token"],
    "code_challenge_methods_supported": ["S256"],
    "token_endpoint_auth_methods_supported": ["none"],
    "scopes_supported": ["read", "write"],
    "client_id_metadata_document_supported": true,
    "authorization_response_iss_parameter_supported": true
  }
  ```

Новый роут `api/src/routes/oauth.js` (часть эндпоинтов без `authenticate`, часть с ним):

1. `GET /api/oauth/authorize` (публичный, для браузера)
   - query: `response_type=code`, `client_id`, `redirect_uri`, `code_challenge`,
     `code_challenge_method=S256`, `scope`, `state?`, `resource`.
   - проверки: клиент известен (DCR-запись или CIMD: скачать и провалидировать документ, если
     ещё не закэширован), `response_type=code`, `redirect_uri` точное совпадение со списком
     клиента (только `https`/loopback `http`, без fragment), `code_challenge_method=S256`,
     `code_challenge` 43..128 base64url-символов, `resource === MCP_RESOURCE`, scopes
     нормализуются по D4 (`read`, `read write`; иначе `invalid_scope`). Ошибки до редиректа на
     клиента отдавать как HTML/JSON 400 (не редиректить на невалидный redirect_uri); после
     валидного redirect_uri — редирект с `error` по spec (с `state` и `iss`, если есть).
   - создать `oauth_authorization_requests` (request_id — 32 случайных байта base64url), редирект
     302 на `${FRONTEND_URL}/#/oauth/consent?request_id=...`.

2. `GET /api/oauth/consent/:requestId` (JWT `authenticate`)
   - отдаёт для экрана: `clientName`, `scopes`, `redirectUri` (хост), `resource`, `expiresAt`;
   - pending и не истёк, иначе 404 (неизвестный) / 410 (истёк или уже обработан).

3. `POST /api/oauth/consent/:requestId` (JWT `authenticate`)
   - body `{ decision: "approve" | "deny" }`.
   - approve: в транзакции перевести request в approved с блокировкой строки (защита от двойного
     клика; если уже `approved`/`denied` — 409), создать/обновить `oauth_grants` для
     `(userId, clientId, resource)` со scopes. Если у активного grant меняется набор scopes
     (например, было `read write`, стало `read`), обновить `grant.scopes` и отозвать все прежние
     access/refresh токены этого grant, чтобы сужение прав действовало сразу. Сгенерировать
     code (`lfy_ac_…`, 32 случайных байта base64url), сохранить sha256-хеш, вернуть
     `{ redirectUrl }` = redirect_uri + `code` + `state` + `iss`.
   - deny: атомарно перевести в denied, вернуть `redirectUrl` с `error=access_denied`, `state`,
     `iss`.
   - истёкший request — 410 без изменения состояния.
   - ошибки consent API в существующем формате `{ error, message }`: `CONSENT_NOT_FOUND` (404),
     `CONSENT_EXPIRED` (410), `CONSENT_ALREADY_PROCESSED` (409), `VALIDATION_ERROR` (400). Фронт
     показывает i18n-сообщение по коду с общим fallback.

4. `POST /api/oauth/token` (публичный, `application/x-www-form-urlencoded`, CORS по D15)
   - подключить `@fastify/formbody` или scoped content-type parser.
   - `grant_type=authorization_code`: `code`, `redirect_uri`, `client_id`, `code_verifier`.
     Проверить hash кода, не использован, не истёк, client_id и redirect_uri совпадают, PKCE S256
     (`BASE64URL(SHA256(code_verifier)) === codeChallenge`; `code_verifier` 43..128 символов
     unreserved), resource. Если в token-запросе передан `resource`, он обязан совпадать с
     `MCP_RESOURCE` (иначе `invalid_target`). Погасить код атомарным
     `UPDATE … SET consumed_at = NOW() WHERE code_hash = … AND consumed_at IS NULL AND expires_at > NOW() RETURNING …`
     (двойное использование параллельными запросами невозможно), выдать access
     (`lfy_oat_…`, 1 ч) и refresh (`lfy_rt_…`, 30 дн, familyId), вернуть
     `{ access_token, token_type: "Bearer", expires_in: 3600, refresh_token, scope }`. Коды и
     токены генерируются из 32 случайных байт (`crypto.randomBytes(32).toString('base64url')`).
   - `grant_type=refresh_token`: `refresh_token`, `client_id`. Ротация в транзакции с блокировкой
     строки refresh-токена: старый помечается `rotatedAt`, выдаётся новая пара; если предъявлен
     уже ротированный/отозванный токен — отозвать весь grant (вместе с его access/refresh
     токенами) и вернуть `invalid_grant`. Проверять срок и client_id; при переданном `resource` —
     совпадение.
   - ошибки OAuth: `400 { error: "invalid_request"|"invalid_grant"|"invalid_client"|"invalid_scope"|"invalid_target"|"unsupported_grant_type", error_description? }`, `Cache-Control: no-store`, `Pragma: no-cache`; CORS-заголовки есть и на ошибках.

5. `POST /api/oauth/revoke` (публичный, form-urlencoded: `token`, `client_id?`, CORS по D15) — отзыв по
   RFC 7009: для refresh — отозвать grant, для access — пометить revoked; отвечать 200 всегда,
   если токен не найден.

6. `POST /api/oauth/register` (DCR RFC 7591, публичный, rate limit 10/час по IP, CORS по D15)
   - body JSON: `redirect_uris` (1..10; `https` или loopback `http://localhost`,
     `http://127.0.0.1`, `http://[::1]` для native; без fragment), `client_name` (1..200),
     `token_endpoint_auth_method` только `none`, `grant_types`, `response_types`,
     `application_type` (native|web).
   - вернуть 201 `{ client_id: "lfy_client_…", client_name, redirect_uris, token_endpoint_auth_method: "none", grant_types, response_types }`.
   - сохранить в `oauth_clients` source `dcr`.

7. CIMD-валидатор в `api/src/services/oauth-client.service.js`:
   - если `client_id` — HTTPS URL с path: fetch с таймаутом 5 с, лимитом тела 64 КБ, только
     допустимые редиректы (проверять каждый hop, максимум 1–2), запрет private/link-local/metadata
     IP (DNS resolve + IP check, отдельно IPv4 и IPv6), кэш по Cache-Control (по умолчанию 1 ч).
   - документ обязан содержать `client_id` (точно равен URL), `client_name`, `redirect_uris`
     (валидировать схемы как в D5/D6 и запрещать fragment).
   - кэш в памяти процесса: `Map` с лимитом (например 500 записей) и TTL по Cache-Control
     (по умолчанию 1 ч); при успешной проверке делать upsert в `oauth_clients` (`source: 'cimd'`,
     `metadata` — документ, обновлять `name`, `redirectUris`, `lastSeenAt`), чтобы consent и
     список подключённых клиентов читали имя из БД.
   - ошибки — `invalid_client`; не логировать тела с токенами.

### CORS и Origin (публичный MCP)

Глобальный `@fastify/cors` остаётся как есть: только `FRONTEND_ORIGINS`, `credentials: true`,
для кабинета. Для публичного MCP его не расширяем. Вместо этого добавить отдельный scoped-плагин
`api/src/plugins/public-cors.js` (или явные `onRequest`/`onSend`-хуки в перечисленных роутах),
который навешивает CORS на:

- `GET /.well-known/oauth-protected-resource`, `GET /.well-known/oauth-protected-resource/mcp`,
  `GET /.well-known/oauth-authorization-server`;
- `POST /mcp`, `OPTIONS /mcp`, при необходимости `GET /mcp`, `DELETE /mcp`;
- `POST /api/oauth/token`, `POST /api/oauth/revoke`, `POST /api/oauth/register`;
- `GET /api/oauth/authorize` (обычная навигация браузера, CORS не обязателен, но не мешает).

Параметры по D15: `credentials: false`, `origin` = `*` по умолчанию или allowlist из
`MCP_ALLOWED_ORIGINS`, `methods: GET,POST,DELETE,OPTIONS`, `allowedHeaders: Authorization,
Content-Type, Accept, MCP-Protocol-Version, MCP-Session-Id, Last-Event-ID`, `exposedHeaders:
WWW-Authenticate, MCP-Protocol-Version, MCP-Session-Id`, `maxAge: 600`. Preflight `OPTIONS`
отвечает 204 без аутентификации. CORS-заголовки должны быть и на 401/403/400-ответах, включая
`WWW-Authenticate` в exposed headers. Cookies в MCP/OAuth-флоу не используются: только Bearer в
`Authorization`; токены никогда не передаются в query string.

Чтобы не получить дублирующиеся заголовки, публичные пути нужно исключить из глобального
CORS-хука (проверка URL в опции `origin`/хуке) либо публичный плагин должен выполняться после
него и перезаписывать `Access-Control-Allow-Origin`/`Credentials`; на публичных ответах должна
быть одна пара CORS-заголовков, без `credentials: true`.

Проверка `Origin` (только для `/mcp`): если `MCP_ALLOWED_ORIGINS` не `*`, то при наличии
`Origin` вне allowlist — 403; запросы без `Origin` (server-to-server Claude/Cursor/OpenCode)
разрешены; для allowlist в ответах с `Access-Control-Allow-Origin: <origin>` добавлять
`Vary: Origin` и не кэшировать ответ прокси как общий. При `*` публичный MCP принимает браузерные
запросы с любого origin; защита держится на Bearer-токене, который браузерный клиент получает
только через OAuth consent пользователя.
Кабинетные `/api/oauth/consent*`, `/api/oauth/grants*` и остальные `/api/**` не попадают под
публичный CORS и сохраняют `FRONTEND_ORIGINS` + `credentials`.

### MCP-эндпоинт

- Зарегистрировать в `api/src/app.js` маршруты `POST /mcp` (и при необходимости `GET/DELETE`
  через адаптер SDK; для stateless 2026 GET/DELETE можно отдавать 405). `OPTIONS /mcp` — 204
  через публичный CORS-плагин.
- Аутентификация: `Authorization: Bearer lfy_oat_…` → `verifyOAuthAccessToken`: hash → запись
  в `oauth_access_tokens` → не revoked/не истёк → grant активен → resource === MCP_RESOURCE →
  вернуть `AuthInfo { clientId, scopes, expiresAt, resource, extra: { sub: userId, grantId } }`.
  Обновлять `lastUsedAt` у токена и grant не чаще раза в 60 секунд.
- 401: `WWW-Authenticate: Bearer resource_metadata="${API_PUBLIC_URL}/.well-known/oauth-protected-resource", scope="read"`, JSON-RPC ошибка; CORS-заголовки присутствуют. 403 `insufficient_scope`: заголовок с нужным scope `write`.
- Проверка `Origin` по D15. Запросы без `Origin` (server-to-server Claude) разрешены.
- `createMcpHandler` + `McpServer` из `@modelcontextprotocol/server`; `createServer` создаёт
  свежий `McpServer` на запрос; в каждом инструменте брать `userId` из auth-контекста запроса
  (проверить API SDK: `extra.authInfo` / аргументы handler). Пакеты Fastify/Node-адаптера
  подключить как зависимости `api/package.json`.
- В БД MCP-хендлеры ходят через `db` и `records.service.js`. Внешний поиск — через
  `external.service.js`. Активности пишутся через `activity.service.js` (create/update/delete
  записей логируются так же, как REST).

### Рефакторинг записей

Вынести из `api/src/routes/records.js` в `api/src/services/records.service.js`:
`listRecords(userId, category?, limit?)`, `listAllGrouped(userId)`, `getRecord(userId, id)`,
`findRecord(userId, id)`, `createRecord(userId, category, input)`, `updateRecord(userId, id, input)`,
`deleteRecord(userId, id)`, `bulkDeleteRecords(userId, ids)`, `getStats(userId)`,
`searchRecords(userId, query, category?)`. Роуты становятся тонкими, ответы и статусы не меняются.
Валидация полей — существующие `RECORD_BODY_SCHEMA`-ограничения (score 0..5, длины, category enum)
+ допустимые `label` по категории для MCP-схем (взять из `src/stores/records.store.js`; для REST
поведение не ужесточать неожиданно: новый запрет неизвестного label допустим только если явно
покрыть тестами и проверить фронт). Покрыть сервис unit-тестами или проверить REST через
существующие сценарии.

Уточнения для новых методов:

- `getStats(userId)` возвращает `{ total, categories: { [category]: { count, averageScore, liked } } }`
  по всем `VALID_CATEGORIES`; у пустой категории `count: 0, averageScore: 0, liked: 0`; average
  округляется до 2 знаков.
- `searchRecords(userId, query, category?)`: `query.trim()`, если пусто — `[]`; регистронезависимый
  substring по `title` через `ILIKE` с экранированием `%`, `_`, `\` и `ESCAPE '\'`; максимум 50.
- `updateRecord` не меняет `category` (как и REST PUT), только `title`, `label`, `score`, `liked`,
  `season`, `episode`; пустой объект — ошибка `No fields to update`.
- Допустимые `label` по категориям (для MCP-схем и описаний инструментов):
  `games: playing_now, plan_to_play, on_hold, completed, dropped`;
  `tvshows: watching_ongoing, watching_now, plan_to_watch, on_hold, watched_all, dropped`;
  `films: plan_to_watch, watched, dropped`;
  `anime: watching_ongoing, watching_now, plan_to_watch, on_hold, watched_all, dropped`;
  `manga: read_ongoing, read_now, plan_to_read, on_hold, read, dropped`;
  `books: read_now, plan_to_read, on_hold, read, dropped`;
  `music: listening_now, on_repeat, plan_to_listen, listened_all, dropped`.

### MCP-инструменты v1

| Инструмент | Вход | Scope | Поведение / аннотации |
|---|---|---|---|
| `list_records` | `category?`, `limit` 1..200 (50) | `read` | `records.service.listRecords`; `readOnlyHint: true` |
| `get_record` | `id` uuid | `read` | поиск по id; `readOnlyHint: true` |
| `search_records` | `query`, `category?` | `read` | substring по title без регистра, до 50; `readOnlyHint: true` |
| `get_collection_stats` | — | `read` | count/average score/liked по категориям; `readOnlyHint: true` |
| `search_external` | `query`, `category` enum | `read` | `externalSearch`; `openWorldHint: true` |
| `create_record` | `category`, `title`, `label`, `score?` 0..5, `liked?`, `season?`, `episode?` | `write` | создаёт и логирует активность; `destructiveHint: false` |
| `update_record` | `id` + хотя бы одно поле | `write` | partial update; `destructiveHint: false` |
| `delete_record` | `id` uuid | `write` | найти → удалить → вернуть запись; `destructiveHint: true`; в description требование явного подтверждения пользователем и точного id |

Ответы — компактный JSON, ошибки — `content` с текстом и `isError: true`. Описания
`create_record`/`update_record` перечисляют допустимые `label` по категориям. Инструмент с
недостаточным scope возвращает текст «Недостаточно прав: подключите коннектор заново с правом
записи» (или 403 шага up-scope, если SDK позволяет корректно отдать WWW-Authenticate; выбрать
по спецификации step-up и проверить на Claude/Cursor).

### Фронтенд

Маршруты:
- `/oauth/consent` (name `OAuthConsent`, `requiresAuth: true`, без отображения в меню) —
  страница согласия. Если пользователь не авторизован, router guard уводит на
  `/login?redirect=/oauth/consent?request_id=…`; после входа возвращает на исходный путь
  (см. раздел «Возврат на исходную страницу после входа»). На странице: имя клиента,
  запрашиваемые права человеческим языком («Читать вашу коллекцию», «Создавать, изменять и
  удалять записи»), предупреждение для `write`, кнопки «Разрешить» / «Отклонить», состояния
  загрузки/ошибки/истёкшего запроса. После решения — `window.location.href = redirectUrl`
  (домен клиента).
- `/settings/mcp` — дочерний маршрут существующего `/settings`:
  `{ path: 'mcp', name: 'SettingsMcp', component: () => import('@/features/settings/components/SettingsMcpSection.vue') }`.
  В `SettingsPage.vue` добавить в `sections` пункт `SettingsMcp` с подписью
  `t('settings.navigation.mcp')` и иконкой `PhRobot` (или `PhPlugsConnected`) из `phosphor-vue`;
  порядок — после `Export`. Отдельной страницы `/agent` и изменений в `LyHeaderProfile.vue` нет.

`SettingsMcpSection.vue` — карточка `n-card` в стиле остальных разделов настроек, внутри:
- блок подключения `LyAgentConnect.vue`: MCP URL `${API_PUBLIC_URL}/mcp` с кнопкой копирования;
  поле для копирования и Safari-safe fallback (`document.execCommand('copy')` при отсутствии
  `navigator.clipboard`);
- инструкция с вкладками клиентов:
  - Claude: Customize → Connectors → Add custom connector → имя + URL → OAuth → вход в
    Listify → «Разрешить»;
  - Cursor / VS Code: Add MCP server по URL, OAuth в браузере;
  - OpenCode / другие remote MCP: пример конфига с `type: "remote"`, `url`, `oauth: {}`
    (сверить актуальный формат OpenCode по документации OpenCode);
- блок «Подключённые агенты» `LyAgentClients.vue`: список активных grants пользователя — имя
  клиента (из `oauth_clients`), scopes, дата подключения, последняя активность; кнопка
  «Отозвать» с подтверждением (`useDialog`), после отзыва список обновляется;
- пустое состояние, если подключений нет.

URL MCP на фронте: в `src/features/agent/mcpUrl.js` получить базу из `getApiBaseUrl()`:
если она абсолютная (`http(s)://…/api`) — отрезать `/api` и добавить `/mcp`; если пустая
(same-origin production) — `${window.location.origin}/mcp`. Это покрывает dev
(`http://localhost:3001/mcp`), same-origin production и отдельный API через `VITE_API_URL`.
Отдельный `API_PUBLIC_URL` на фронт не пробрасываем.

API для страницы (JWT `authenticate`, только JWT; OAuth-токены не должны управлять grants):
- `GET /api/oauth/grants` → `{ id, clientId, clientName, scopes, createdAt, lastUsedAt }` только
  активные grants текущего пользователя.
- `DELETE /api/oauth/grants/:id` → 204; чужой grant → 404; отзывает все токены grant.

Новые файлы: `src/views/OAuthConsentView.vue`,
`src/features/settings/components/SettingsMcpSection.vue`,
`src/features/agent/components/LyAgentConnect.vue`, `LyAgentClients.vue`,
`src/features/agent/mcpUrl.js`, `src/features/oauth/components/LyOAuthConsent.vue`,
`src/features/auth/redirect.js`; API-вызовы через `src/api/client.js` (`api.get/post/delete`).

i18n: namespace `agent` и `oauthConsent` во всех 8 локалях (`en`, `ru`, `de`, `es`, `fr`, `pl`,
`ro`, `uk`), плюс ключ `settings.navigation.mcp` в той же локали; одинаковый набор ключей,
английский — эталон. Названия клиентов и JSON-конфиги не переводятся. Проверка
`npm run check:locales` (входит в `prebuild`) должна проходить.

### Файлы бэкенда

- `api/src/services/oauth-token.service.js` — генерация/хеширование токенов и кодов, PKCE
  (`S256`), создание/поиск/ротация/отзыв, проверка access-токена (`verifyOAuthAccessToken`),
  `requireScope` хелпер.
- `api/src/services/oauth-client.service.js` — DCR-регистрация, CIMD fetch/валидация/кэш,
  проверка redirect_uri, SSRF-защита.
- `api/src/services/oauth-grant.service.js` — authorization requests, consent approve/deny,
  grants list/revoke.
- `api/src/routes/oauth.js` — discovery, authorize, consent API, token, revoke, register,
  grants, плюс CORS-хуки публичных OAuth-эндпоинтов (или сквозной `public-cors.js`).
- `api/src/plugins/public-cors.js` — публичный CORS для `/mcp`, discovery и публичных OAuth
  эндпоинтов без `credentials` (D15), не затрагивая глобальный CORS.
- `api/src/mcp/server.js` — `createMcpHandler`/`McpServer`, регистрация инструментов.
- `api/src/mcp/auth.js` — bearer auth/scope проверка, WWW-Authenticate, AuthInfo.
- `api/src/mcp/tools.js` — схемы zod и хендлеры инструментов.
- `api/src/services/records.service.js` — вынесенная логика записей.
- `api/src/routes/records.js` — использовать сервис.
- `api/src/app.js` — регистрация oauth-роутов, raw `/mcp`, formbody, публичный CORS-плагин,
  Swagger-тег `OAuth`.
- `api/package.json` — `@modelcontextprotocol/server`, адаптер (`@modelcontextprotocol/node` /
  Fastify-адаптер), `zod`, `@fastify/formbody`.
- Тесты: `api/src/services/oauth-token.service.test.js` (PKCE, хеши, ротация, reuse detection,
  истечение, scope), `oauth-client.service.test.js` (валидация redirect_uri, CIMD SSRF-кейсы),
  `api/src/routes/oauth.test.js` или интеграционный сценарий через `app.inject` и тестовую БД
  (CORS preflight/headers, OAuth flow, ошибки), при необходимости тесты redirect-хелпера.

### Документация

- В `README.md` и `README.ru.md` — раздел «AI-агенты / MCP»: URL `/mcp`, OAuth-подключение,
  список инструментов и scopes, ссылка на страницу `Настройки → MCP` (`/settings/mcp`).
- В `api/.env.example` — `API_PUBLIC_URL`, `FRONTEND_URL` (уже есть), `MCP_ALLOWED_ORIGINS`
  с комментариями и исправленный `PORT=3001`.

## Порядок выполнения

1. **Схема и миграции**: таблицы OAuth, индексы (включая partial unique для активных grants),
   `db:generate`, `db:migrate`; проверить на чистой БД.
2. **OAuth-сервисы**: генерация/хеши токенов, PKCE, коды, refresh-ротация, grants, CIMD/DCR
   валидация. Unit-тесты.
3. **OAuth HTTP и CORS**: discovery-эндпоинты, authorize → consent API → token/refresh/revoke,
   register, grants list/revoke, публичный CORS-плагин. Проверить curl-сценарий: authorize URL →
   request_id → approve JWT → token → refresh → revoke; ошибки PKCE/redirect/resource/scope;
   OPTIONS/preflight и CORS-заголовки на успехе и ошибках.
4. **Рефакторинг записей** в `records.service.js`, проверить, что REST-поведение не изменилось.
5. **MCP-эндпоинт**: подключить SDK (свериться с Context7), `requireBearerAuth`/scope,
   инструменты, `/mcp` в Fastify, public CORS. Проверить через MCP Inspector (OAuth flow в
   браузере) и curl с выданным access-токеном: `initialize`, `tools/list`, `tools/call`.
6. **Фронтенд**: consent-страница, возврат после логина/регистрации/Google (redirect-хелпер),
   под-страница `/settings/mcp` с пунктом в `SettingsPage.vue`, инструкция, подключённые
   агенты, i18n на все локали.
7. **Документация и env**.
8. **Финальная проверка**: сценарии ниже, включая подключение реального Claude custom
   connector (если есть доступ) или Claude Code / Cursor / MCP Inspector.

## Проверка

- `cd api && npm test` — unit-тесты OAuth-сервисов и существующие тесты.
- `cd api && npm run db:generate && npm run db:migrate` — миграция применяется без ошибок.
- OAuth curl-сценарий (скрипт или ручной):
  - discovery-документы отдают правильные `issuer`, `resource`, `authorization_servers`,
    endpoints и `client_id_metadata_document_supported`, с публичными CORS-заголовками;
  - DCR возвращает `client_id` и сохраняет redirect_uris;
  - authorize с неверным redirect_uri / resource / plain PKCE / `javascript:` redirect_uri → ошибка без редиректа;
  - повторный approve того же request → 409, истёкший request → 410, неизвестный → 404;
  - `scope` отсутствует → выдаётся `read`; `scope=write` без `read` → `invalid_scope`;
  - authorize → consent approve → token → access token работает на `/mcp`;
  - неверный `code_verifier` → `invalid_grant`; повторный code → ошибка;
  - refresh ротирует токен; повтор старого refresh → grant отозван, оба токена не работают;
  - повторный consent с более узкими scopes (`read write` → `read`) отзывает старые токены, новый access не может писать;
  - access-токен с `read` на `create_record` → недостаточно прав; с `write` → запись создаётся;
  - отзыв grant через `DELETE /api/oauth/grants/:id` → MCP-запрос сразу 401;
  - access-токен истёк → 401 с `WWW-Authenticate` и `resource_metadata` (заголовок доступен
    браузеру через CORS).
- CORS:
  - `OPTIONS /mcp` с `Origin: https://claude.ai` и `Access-Control-Request-Headers: authorization, content-type, mcp-protocol-version` → 204 и корректные `Access-Control-Allow-*`;
  - при `MCP_ALLOWED_ORIGINS=*` запрос с любым `Origin` допустим; при allowlist чужой `Origin` → 403, без `Origin` → проходит;
  - 401/403 на `/mcp` и ошибки `/api/oauth/token` содержат `Access-Control-Allow-Origin` и (для MCP) `WWW-Authenticate` в exposed headers;
  - кабинетные `/api/oauth/consent/*` и `/api/oauth/grants*` не отдают `Access-Control-Allow-Origin: *` и сохраняют credentials-политику.
- MCP Inspector: подключение по URL с OAuth, список 8 инструментов, вызовы
  `list_records`, `create_record`, `update_record`, `delete_record`, `search_external`.
- Браузер: `Настройки → MCP` (`/settings/mcp`) → URL копируется; пункт в навигации настроек
  виден на desktop и mobile; инструкция открывается; подключение через Claude (custom connector)
  или Cursor проходит OAuth; consent показывает имя клиента и права; «Отклонить» возвращает
  `access_denied`; «Отозвать» убирает агента из списка и ломает его доступ.
- Возврат после входа:
  - неавторизованный открывает `/oauth/consent?request_id=…` → логин → возврат на consent с тем же `request_id`;
  - то же через регистрацию, через Google-вход и после перезагрузки страницы логина (target из sessionStorage);
  - `/login?redirect=//evil.com`, `https://evil.com`, `/login` и `/auth/google/callback` игнорируются (fallback `/`);
  - уже авторизованный пользователь с `/login?redirect=/settings/mcp` сразу попадает на `/settings/mcp`.
- `npm run lint`, `npm run build` в корне; все 8 локалей с одинаковыми ключами `agent`,
  `oauthConsent` и `settings.navigation.mcp`.
- Безопасность: сырые токены/коды не попадают в логи; `Origin` проверяется по D15; CIMD не ходит
  на private IP; токены не передаются в query string; redirect_uri сверяется точно; grant одного
  пользователя недоступен другому; внешний `redirect` после входа игнорируется.

## Известные ограничения

- Только публичные OAuth-клиенты (`none` + PKCE); confidential-клиенты с `client_secret` не
  поддерживаются в v1.
- Нет статических API-токенов и локального stdio-сервера; CLI-агенты без OAuth не подключатся.
  Это можно добавить следующим планом, переиспользуя таблицы/права.
- Очистка истёкших authorization requests/codes/tokens не автоматизирована; можно добавить
  периодическую задачу или удалять при обращении.
- Страница MCP живёт как под-страница `/settings/mcp`; отдельной страницы `/agent` нет.
