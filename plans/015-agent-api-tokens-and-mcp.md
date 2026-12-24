# 015 — Подключение MCP-агентов пользователей через OAuth 2.1

- **Статус**: READY — готово к реализации в следующей сессии
- **Область**: `api/src/**`, `api/drizzle/**`, `api/package.json`, `api/.env.example`, `src/views/AgentPage.vue`, `src/views/OAuthConsentView.vue`, `src/features/agent/**`, `src/features/oauth/**`, `src/router/**`, `src/views/auth/LoginView.vue`, `src/stores/auth.store.js`, `src/components/layout/ly-header/LyHeaderProfile.vue`, `src/i18n/locales/*.json`, `README.md`, `README.ru.md`
- **Схема БД**: новые таблицы OAuth (`oauth_clients`, `oauth_authorization_requests`, `oauth_authorization_codes`, `oauth_grants`, `oauth_access_tokens`, `oauth_refresh_tokens`); существующие таблицы не менять
- **Зависит от**: ничего. План [014](014-import-from-external-services.md) (страница `/settings`) в коде отсутствует; страница агентов делается отдельным маршрутом `/agent` и позже может переехать в `/settings`.
- **Затрагивает**: `api/src/app.js`, `api/src/db/schema.js`, `api/src/routes/records.js`, `api/src/services/activity.service.js`

## Цель

Пользователь Listify заходит в кабинет, открывает страницу агента, копирует URL MCP-эндпоинта
`https://<api-host>/mcp` и добавляет его в Claude (или другой MCP-клиент). Клиент сам проводит
OAuth 2.1: открывает страницу входа Listify, показывает экран согласия, получает токен,
привязанный к этому MCP-эндпоинту и этому пользователю. Агент читает, создаёт, изменяет и
удаляет записи его коллекции. На странице агента пользователь видит подключённые клиенты и
может отозвать доступ.

Это продуктовый сценарий для всех пользователей, а не локальный stdio-сервер. Поэтому основа —
удалённый MCP по Streamable HTTP и полноценный OAuth 2.1 по спецификации MCP 2026-07-28.

## Non-goals (v1)

- Не делаем локальный stdio-сервер и статические API-токены. Они могут понадобиться позже для
  CLI-агентов без OAuth, но не входят в эту версию.
- Не делаем MCP-инструменты для кастомных списков, активностей, настроек, импорта/экспорта и
  управления токенами. Только записи (`records`), статистика и внешний поиск.
- Не поддерживаем confidential-клиентов с `client_secret`; v1 — публичные клиенты
  (`token_endpoint_auth_method: "none"`) с PKCE S256. Это покрывает Claude, Cursor, VS Code,
  Claude Code, OpenCode.
- Не делаем отдельный scope `delete`: удаление входит в `write`.
- Не поддерживаем enterprise-managed authorization (ID-JAG) и делегирование между аккаунтами.

## Принятые решения

| # | Решение |
|---|---|
| D1 | MCP-эндпоинт живёт в существующем Fastify-приложении API на `POST /mcp` (Streamable HTTP, stateless, спецификация 2026-07-28 с обратной совместимостью через SDK). Отдельный сервис не поднимаем. |
| D2 | Канонический ресурс MCP: `${API_PUBLIC_URL}/mcp`. Issuer Authorization Server: `${API_PUBLIC_URL}`. URL фронтенда для экрана согласия: `FRONTEND_URL`. Все три задаются env; в dev это `http://localhost:3001` и `http://localhost:5173`. |
| D3 | Listify API одновременно MCP resource server и OAuth 2.1 authorization server. Access- и refresh-токены непрозрачные (`lfy_oat_…`, `lfy_rt_…`), в БД только sha256-хеши. Валидация access-токена — поиск по хешу в `oauth_access_tokens` с проверкой срока, ресурса, scopes и отзыва grant. Непрозрачные токены дают мгновенный отзыв и не требуют ключей JWT для MCP. |
| D4 | Scopes: `read` и `write` (`write` включает удаление). `write` не выдаётся без `read`. Каждый инструмент MCP проверяет scope; при нехватке возвращает понятную ошибку с инструкцией переподключить коннектор с правом записи. |
| D5 | Регистрация клиентов: CIMD (Client ID Metadata Documents) как основной путь и Dynamic Client Registration (RFC 7591) как fallback для Cursor и старых клиентов. CIMD — только HTTPS URL с path; сервер скачивает документ с SSRF-защитой, проверяет `client_id === URL` и `redirect_uris`. |
| D6 | Выдача grant: authorization code + PKCE S256 (plain запрещён), срок кода 5 минут, одноразовый. Redirect URI сверяется точно со списком клиента. Параметр `resource` (RFC 8707) обязателен и должен совпадать с `${API_PUBLIC_URL}/mcp`; access-токен привязан к этому ресурсу. В ответе авторизации возвращается `iss` (RFC 9207), в discovery — `authorization_response_iss_parameter_supported: true`. |
| D7 | Access-токен живёт 1 час; refresh-токен 30 дней, одноразовый, ротация при каждом обновлении, при повторном использовании старый токен и весь grant отзываются. Отзыв grant в UI удаляет/помечает все его access- и refresh-токены, доступ пропадает сразу. |
| D8 | Экран согласия — Vue-страница `/oauth/consent` в кабинете. `/api/oauth/authorize` валидирует запрос, сохраняет его в `oauth_authorization_requests` и редиректит браузер на `FRONTEND_URL/#/oauth/consent?request_id=…`. Страница требует входа; после входа через `LoginView` пользователь возвращается на consent. Согласие подтверждается JWT-запросом к API; API возвращает финальный redirect URL с `code` и `state`. |
| D9 | Discovery: `GET /.well-known/oauth-protected-resource` и `GET /.well-known/oauth-protected-resource/mcp` отдают RFC 9728; `GET /.well-known/oauth-authorization-server` — RFC 8414. На 401 MCP отвечает `WWW-Authenticate: Bearer resource_metadata="…", scope="read"`. |
| D10 | Рефакторинг: логику CRUD записей и логирование активностей вынести из `api/src/routes/records.js` в `api/src/services/records.service.js`; и REST-роуты, и MCP-инструменты вызывают сервис. Контракт существующих REST-ответов не менять. |
| D11 | MCP-инструменты v1: `list_records`, `get_record`, `search_records`, `get_collection_stats`, `search_external`, `create_record`, `update_record`, `delete_record`. Инструменты работают в процессе API с `db` и сервисами, без HTTP-проксирования. |
| D12 | `delete_record` требует точный UUID, читает запись, удаляет и возвращает удалённую. Массовое удаление (`DELETE /api/records`) в MCP не оборачиваем. Аннотации: чтение `readOnlyHint: true`, удаление `destructiveHint: true`. |
| D13 | Страница `/agent` в v1 показывает URL MCP-эндпоинта, инструкцию для Claude/Cursor/OpenCode и список подключённых клиентов (connected apps) с отзывом. Создание статических токенов на странице не делаем. |
| D14 | SDK: актуальный `@modelcontextprotocol/server` + Fastify/Node-адаптер из семейства `@modelcontextprotocol/*`, zod v4. Перед реализацией сверить точные имена пакетов и API через Context7 (`/websites/modelcontextprotocol_io_specification_2026-07-28` и `/modelcontextprotocol/modelcontextprotocol`): `createMcpHandler`, адаптер Fastify, `requireBearerAuth`, `AuthInfo`, регистрация handler. |

## Архитектура

### Поток подключения

```
1. Пользователь: /agent → копирует URL https://api.example.com/mcp
2. В Claude: Add custom connector → URL → OAuth
3. Claude: POST /mcp без токена → 401 + WWW-Authenticate resource_metadata=…
4. Claude: GET /.well-known/oauth-protected-resource → authorization_servers=[API_PUBLIC_URL]
5. Claude: GET /.well-known/oauth-authorization-server → authorize/token/register/revoke
6. Claude: регистрация CIMD (client_id = HTTPS URL) или POST /api/oauth/register (DCR)
7. Браузер: GET /api/oauth/authorize?response_type=code&client_id=…&redirect_uri=…
   &code_challenge=…&code_challenge_method=S256&resource=…&scope=read write&state=…
   → API сохраняет request_id → редирект на FRONTEND_URL/#/oauth/consent?request_id=…
8. Фронтенд: не залогинен → /login?redirect=/oauth/consent?request_id=…
   После логина → consent: имя клиента, scopes, кнопки «Разрешить» / «Отклонить»
9. POST /api/oauth/consent/:requestId (JWT) → code + state → редирект на redirect_uri клиента
10. Claude (server-to-server): POST /api/oauth/token (form-urlencoded, code + code_verifier)
    → access_token 1h + refresh_token 30d
11. Claude: POST /mcp с Authorization: Bearer lfy_oat_… → инструменты работают от userId
12. Пользователь: /agent → «Подключённые агенты» → «Отозвать» → доступ пропал сразу
```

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
- уникальный индекс `(userId, clientId, resource)` по активным (частичный или проверка в коде)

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

### OAuth endpoints (API)

Настройки из env (добавить в `api/.env.example` и проверять при старте в production):
`API_PUBLIC_URL` (например `https://listify-me.up.railway.app`), `FRONTEND_URL` (например
`https://listify-me.up.railway.app` или отдельный домен кабинета). В dev defaults:
`http://localhost:3001` и `http://localhost:5173`.

Discovery (без префикса `/api`, на корне API):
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
     ещё не закэширован), `response_type=code`, `redirect_uri` точное совпадение,
     `code_challenge_method=S256`, `resource === MCP_RESOURCE`, scopes — подмножество
     `{read, write}`, `write` только с `read`. Ошибки до редиректа на клиента отдавать как
     HTML/JSON 400 (не редиректить на невалидный redirect_uri); после валидного redirect_uri —
     редирект с `error` по spec.
   - создать `oauth_authorization_requests`, редирект 302 на
     `${FRONTEND_URL}/#/oauth/consent?request_id=...`.

2. `GET /api/oauth/consent/:requestId` (JWT `authenticate`)
   - отдаёт для экрана: `clientName`, `scopes`, `redirectUri` (хост), `resource`, `expiresAt`;
   - pending и не истёк, иначе 410/404.

3. `POST /api/oauth/consent/:requestId` (JWT `authenticate`)
   - body `{ decision: "approve" | "deny" }`.
   - approve: атомарно перевести request в approved (защита от двойного клика), создать/обновить
     `oauth_grants` для `(userId, clientId, resource)` со scopes, сгенерировать code
     (`lfy_ac_…`), сохранить hash, вернуть `{ redirectUrl }` = redirect_uri + `code` + `state` + `iss`.
   - deny: вернуть `redirectUrl` с `error=access_denied`, `state`, `iss`.

4. `POST /api/oauth/token` (публичный, `application/x-www-form-urlencoded`)
   - подключить `@fastify/formbody` или scoped content-type parser.
   - `grant_type=authorization_code`: `code`, `redirect_uri`, `client_id`, `code_verifier`.
     Проверить hash кода, не использован, не истёк, client_id и redirect_uri совпадают, PKCE S256
     (`BASE64URL(SHA256(code_verifier)) === codeChallenge`), resource. Погасить код, выдать
     access (`lfy_oat_…`, 1 ч) и refresh (`lfy_rt_…`, 30 дн, familyId), вернуть
     `{ access_token, token_type: "Bearer", expires_in: 3600, refresh_token, scope }`.
   - `grant_type=refresh_token`: `refresh_token`, `client_id`. Ротация: старый помечается
     `rotatedAt`, выдаётся новая пара; если предъявлен уже ротированный/отозванный токен —
     отозвать весь grant и вернуть `invalid_grant`. Проверять срок и client_id.
   - ошибки OAuth: `400 { error: "invalid_request"|"invalid_grant"|"invalid_client"|"invalid_scope", error_description? }`, `Cache-Control: no-store`.

5. `POST /api/oauth/revoke` (публичный, form-urlencoded: `token`, `client_id?`) — отзыв по
   RFC 7009: для refresh — отозвать grant, для access — пометить revoked; отвечать 200 всегда,
   если токен не найден.

6. `POST /api/oauth/register` (DCR RFC 7591, публичный, rate limit 10/час по IP)
   - body JSON: `redirect_uris` (1..10, https или localhost/127.0.0.1 для native),
     `client_name` (1..200), `token_endpoint_auth_method` только `none`, `grant_types`,
     `response_types`, `application_type` (native|web).
   - вернуть 201 `{ client_id: "lfy_client_…", client_name, redirect_uris, token_endpoint_auth_method: "none", grant_types, response_types }`.
   - сохранить в `oauth_clients` source `dcr`.

7. CIMD-валидатор в `api/src/services/oauth-client.service.js`:
   - если `client_id` — HTTPS URL с path: fetch с таймаутом 5 с, лимитом тела 64 КБ, только
     допустимые редиректы, запрет private/link-local/metadata IP (DNS resolve + IP check),
     кэш по Cache-Control (по умолчанию 1 ч).
   - документ обязан содержать `client_id` (точно равен URL), `client_name`, `redirect_uris`.
   - ошибки — `invalid_client`; не логировать тела с токенами.

### MCP-эндпоинт

- Зарегистрировать в `api/src/app.js` маршруты `POST /mcp` (и при необходимости `GET/DELETE`
  через адаптер SDK; для stateless 2026 GET/DELETE можно отдавать 405).
- Аутентификация: `Authorization: Bearer lfy_oat_…` → `verifyOAuthAccessToken`: hash → запись
  в `oauth_access_tokens` → не revoked/не истёк → grant активен → resource === MCP_RESOURCE →
  вернуть `AuthInfo { clientId, scopes, expiresAt, resource, extra: { sub: userId, grantId } }`.
  Обновлять `lastUsedAt` у токена и grant не чаще раза в 60 секунд.
- 401: `WWW-Authenticate: Bearer resource_metadata="${API_PUBLIC_URL}/.well-known/oauth-protected-resource", scope="read"`, JSON-RPC ошибка. 403 `insufficient_scope`: заголовок с нужным scope `write`.
- Проверка `Origin`, если заголовок присутствует: allowlist из env `MCP_ALLOWED_ORIGINS`
  (например `https://claude.ai`, локальный фронтенд) или отклонять неизвестные с 403;
  запросы без Origin (server-to-server Claude) разрешены. Проверить актуальные требования
  спецификации 2026-07-28 через Context7.
- `createMcpHandler` + `McpServer` из `@modelcontextprotocol/server`; `createServer` создаёт
  свежий `McpServer` на запрос; в каждом инструменте брать `userId` из auth-контекста запроса
  (проверить API SDK: `extra.authInfo` / аргументы handler). Пакеты Fastify/Node-адаптера
  подключить как зависимости `api/package.json`.
- В БД MCP-хендлеры ходят через `db` и `records.service.js`. Внешний поиск — через
  `external.service.js`. Активности пишутся через `activity.service.js` (create/update/delete
  записей логируются так же, как REST).

### Рефакторинг записей

Вынести из `api/src/routes/records.js` в `api/src/services/records.service.js`:
`listRecords(userId, category?)`, `listAllGrouped(userId)`, `getRecord(userId, id)`,
`findRecord(userId, id)`, `createRecord(userId, category, input)`, `updateRecord(userId, id, input)`,
`deleteRecord(userId, id)`, `bulkDeleteRecords(userId, ids)`, `getStats(userId)`.
Роуты становятся тонкими, ответы и статусы не меняются. Валидация полей — существующие
`RECORD_BODY_SCHEMA`-ограничения (score 0..5, длины, category enum) + допустимые `label` по
категории для MCP-схем (взять из `src/stores/records.store.js`; для REST поведение не
ужесточать неожиданно: новый запрет неизвестного label допустим только если явно покрыть
тестами и проверить фронт). Покрыть сервис unit-тестами или проверить REST через существующие
сценарии.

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
  `/login?redirect=/oauth/consent?request_id=…`; после логина возвращает на исходный путь.
  Обновить `router.beforeEach` и `LoginView.vue`: принимать только внутренние пути
  (начинающиеся с `/`, без `//`, `http:`, `javascript:`), иначе игнорировать redirect.
  На странице: имя клиента, запрашиваемые права человеческим языком («Читать вашу коллекцию»,
  «Создавать, изменять и удалять записи»), предупреждение для `write`, кнопки
  «Разрешить» / «Отклонить», состояния загрузки/ошибки/истёкшего запроса. После решения —
  `window.location.href = redirectUrl` (домен клиента).
- `/agent` (name `Agent`, `requiresAuth: true`, title `agent.title`) — страница «AI-агенты»:
  - блок подключения: MCP URL `${API_PUBLIC_URL}/mcp` с кнопкой копирования; поле для
    копирования и в Safari-safe fallback;
  - инструкция с вкладками клиентов:
    - Claude: Customize → Connectors → Add custom connector → имя + URL → OAuth → вход в
      Listify → «Разрешить»;
    - Cursor / VS Code: Add MCP server по URL, OAuth в браузере;
    - OpenCode / другие remote MCP: пример конфига с `type: "remote"`, `url`,
      `oauth: {}` (сверить актуальный формат OpenCode по документации OpenCode);
  - блок «Подключённые агенты»: список активных grants пользователя — имя клиента (из
    `oauth_clients`), scopes, дата подключения, последняя активность; кнопка «Отозвать» с
    подтверждением (`useDialog`), после отзыва список обновляется;
  - пустое состояние, если подключений нет.
- Ссылка на `/agent` в поповере `LyHeaderProfile.vue` (иконка `PhRobot` из `phosphor-vue`),
  закрытие поповера при переходе.

API для страницы (JWT `authenticate`, только `authType` JWT; OAuth-токены не должны управлять
grants):
- `GET /api/oauth/grants` → `{ id, clientId, clientName, scopes, createdAt, lastUsedAt }` только
  активные grants текущего пользователя.
- `DELETE /api/oauth/grants/:id` → 204; чужой grant → 404; отзывает все токены grant.

Новые файлы: `src/views/AgentPage.vue`, `src/views/OAuthConsentView.vue`,
`src/features/agent/components/LyAgentConnect.vue`, `LyAgentClients.vue`,
`src/features/oauth/components/LyOAuthConsent.vue`; API-вызовы через `src/api/client.js`
(`api.get/post/delete`).

i18n: namespace `agent` и `oauthConsent` во всех 8 локалях (`en`, `ru`, `de`, `es`, `fr`, `pl`,
`ro`, `uk`), одинаковый набор ключей, английский — эталон. Названия клиентов и JSON-конфиги не
переводятся.

### Файлы бэкенда

- `api/src/services/oauth-token.service.js` — генерация/хеширование токенов и кодов, PKCE
  (`S256`), создание/поиск/ротация/отзыв, проверка access-токена (`verifyOAuthAccessToken`),
  `requireScope` хелпер.
- `api/src/services/oauth-client.service.js` — DCR-регистрация, CIMD fetch/валидация/кэш,
  проверка redirect_uri, SSRF-защита.
- `api/src/services/oauth-grant.service.js` — authorization requests, consent approve/deny,
  grants list/revoke.
- `api/src/routes/oauth.js` — discovery, authorize, consent API, token, revoke, register,
  grants.
- `api/src/mcp/server.js` — `createMcpHandler`/`McpServer`, регистрация инструментов.
- `api/src/mcp/auth.js` — bearer auth/scope проверка, WWW-Authenticate, AuthInfo.
- `api/src/mcp/tools.js` — схемы zod и хендлеры инструментов.
- `api/src/services/records.service.js` — вынесенная логика записей.
- `api/src/routes/records.js` — использовать сервис.
- `api/src/app.js` — регистрация oauth-роутов, raw `/mcp`, formbody, CORS для token/register
  при необходимости, Swagger-тег `OAuth`.
- `api/package.json` — `@modelcontextprotocol/server`, адаптер (`@modelcontextprotocol/node` /
  Fastify-адаптер), `zod`, `@fastify/formbody`.
- Тесты: `api/src/services/oauth-token.service.test.js` (PKCE, хеши, ротация, reuse detection,
  истечение, scope), `oauth-client.service.test.js` (валидация redirect_uri, CIMD SSRF-кейсы),
  при необходимости интеграционный сценарий через `app.inject` и тестовую БД.

### Документация

- В `README.md` и `README.ru.md` — раздел «AI-агенты / MCP»: URL `/mcp`, OAuth-подключение,
  список инструментов и scopes, ссылка на страницу `/agent`.
- В `api/.env.example` — `API_PUBLIC_URL`, `FRONTEND_URL`, `MCP_ALLOWED_ORIGINS` с комментариями.

## Порядок выполнения

1. **Схема и миграции**: таблицы OAuth, индексы, `db:generate`, `db:migrate`; проверить на
   чистой БД.
2. **OAuth-сервисы**: генерация/хеши токенов, PKCE, коды, refresh-ротация, grants, CIMD/DCR
   валидация. Unit-тесты.
3. **OAuth HTTP**: discovery-эндпоинты, authorize → consent API → token/refresh/revoke,
   register, grants list/revoke. Проверить curl-сценарий: authorize URL → request_id →
   approve JWT → token → refresh → revoke; ошибки PKCE/redirect/resource/scope.
4. **Рефакторинг записей** в `records.service.js`, проверить, что REST-поведение не изменилось.
5. **MCP-эндпоинт**: подключить SDK (свериться с Context7), `requireBearerAuth`/scope,
   инструменты, `/mcp` в Fastify. Проверить через MCP Inspector (OAuth flow в браузере) и
   curl с выданным access-токеном: `initialize`, `tools/list`, `tools/call`.
6. **Фронтенд**: consent-страница, возврат после логина, страница `/agent`, инструкция,
   подключённые агенты, ссылка в профиле, i18n на все локали.
7. **Документация и env**.
8. **Финальная проверка**: сценарии ниже, включая подключение реального Claude custom
   connector (если есть доступ) или Claude Code / Cursor / MCP Inspector.

## Проверка

- `cd api && npm test` — unit-тесты OAuth-сервисов и существующие тесты.
- `cd api && npm run db:generate && npm run db:migrate` — миграция применяется без ошибок.
- OAuth curl-сценарий (скрипт или ручной):
  - discovery-документы отдают правильные `issuer`, `resource`, `authorization_servers`,
    endpoints и `client_id_metadata_document_supported`;
  - DCR возвращает `client_id` и сохраняет redirect_uris;
  - authorize с неверным redirect_uri / resource / plain PKCE → ошибка без редиректа;
  - authorize → consent approve → token → access token работает на `/mcp`;
  - неверный `code_verifier` → `invalid_grant`; повторный code → ошибка;
  - refresh ротирует токен; повтор старого refresh → grant отозван, оба токена не работают;
  - access-токен с `read` на `create_record` → недостаточно прав; с `write` → запись создаётся;
  - отзыв grant через `DELETE /api/oauth/grants/:id` → MCP-запрос сразу 401;
  - access-токен истёк → 401 с `WWW-Authenticate` и `resource_metadata`.
- MCP Inspector: подключение по URL с OAuth, список 8 инструментов, вызовы
  `list_records`, `create_record`, `update_record`, `delete_record`, `search_external`.
- Браузер: `/agent` → URL копируется; инструкция открывается; подключение через Claude
  (custom connector) или Cursor проходит OAuth; consent показывает имя клиента и права;
  «Отклонить» возвращает `access_denied`; «Отозвать» убирает агента из списка и ломает его
  доступ; неавторизованный пользователь после логина возвращается на consent; внешний
  `redirect` в `?redirect=` игнорируется.
- `npm run lint`, `npm run build` в корне; все 8 локалей с одинаковыми ключами `agent` и
  `oauthConsent`.
- Безопасность: сырые токены/коды не попадают в логи; `Origin` проверяется; CIMD не ходит на
  private IP; токены не передаются в query string; redirect_uri сверяется точно; grant одного
  пользователя недоступен другому.

## Известные ограничения

- Только публичные OAuth-клиенты (`none` + PKCE); confidential-клиенты с `client_secret` не
  поддерживаются в v1.
- Нет статических API-токенов и локального stdio-сервера; CLI-агенты без OAuth не подключатся.
  Это можно добавить следующим планом, переиспользуя таблицы/права.
- Очистка истёкших authorization requests/codes/tokens не автоматизирована; можно добавить
  периодическую задачу или удалять при обращении.
- Страница `/agent` временно живёт отдельно от `/settings` из плана 014.
