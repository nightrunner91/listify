# <p align="center">Listify</p>

<p align="center">
  <strong>Your personal media collection, always accessible and entirely yours.</strong>
</p>

<p align="center">
  <img src="public/listify-preview.png" alt="Listify Preview">
</p>

<p align="center">
  <strong><img src="https://flagcdn.com/w20/us.png" width="20"> English</strong> | <a href="README.ru.md"><img src="https://flagcdn.com/w20/ru.png" width="20"> Russian</a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Version-1.10.1-blue?style=for-the-badge" alt="Version">
  <img src="https://img.shields.io/badge/License-AGPL--3.0-green?style=for-the-badge" alt="License">
  <img src="https://img.shields.io/badge/Node.js-%3E%3D20.0.0-6da55f?style=for-the-badge&logo=node.js" alt="Node Version">
  <img src="https://img.shields.io/badge/Vue-3.2.47-4fc08d?style=for-the-badge&logo=vue.js" alt="Vue Version">
  <img src="https://img.shields.io/badge/Fastify-5.3.3-000000?style=for-the-badge&logo=fastify" alt="Fastify">
  <img src="https://img.shields.io/badge/PostgreSQL-16-4169e1?style=for-the-badge&logo=postgresql" alt="PostgreSQL">
  <img src="https://img.shields.io/badge/Drizzle--ORM-0.43.1-c5f74f?style=for-the-badge&logo=drizzle" alt="Drizzle ORM">
</p>

## Table of Contents

- [Project Overview](#project-overview)
- [Features](#features)
- [Tech Stack](#tech-stack)
- [Project Structure](#project-structure)
- [Getting Started](#getting-started)
  - [Prerequisites](#prerequisites)
  - [Installation](#installation)
  - [Quick Start](#quick-start)
- [Usage](#usage)
- [Configuration](#configuration)
  - [Environment Variables](#environment-variables)
- [How It Works](#how-it-works)
- [API Reference](#api-reference)
- [AI agents / MCP](#ai-agents--mcp)
  - [Connecting an agent](#connecting-an-agent)
  - [Tools and scopes](#tools-and-scopes)
  - [Security and revocation](#security-and-revocation)
- [Deployment](#deployment)
- [Development](#development)
  - [Running Tests](#running-tests)
- [Contributing](#contributing)
- [License](#license)

## Project Overview

**Listify** is a self-hostable media tracker for games, TV shows, films, anime, manga, books and music. It keeps everything in one private collection without ads, social feeds or third-party trackers. The project is the successor to [Nightlist](https://github.com/nightrunner91/nightlist) and is built with Vue 3, Fastify and PostgreSQL.

## Features

- **Seven media categories** — games, TV shows, films, anime, manga, books and music with statuses, ratings, favourites, notes and progress.
- **Custom lists** — build separate collections for anything that does not fit the default categories.
- **Public profiles and open collections** — opt-in read-only profile pages with per-category and per-list visibility controls.
- **Collection migration** — one-time import from 12 external services plus native JSON/CSV import and export.
- **Metadata search** — autocompletion powered by RAWG, TMDB, Jikan and the iTunes Search API.
- **Privacy and accounts** — email/password login (passwords up to 128 characters, SHA-256 pre-hashed before bcrypt), optional Google sign-in, optional self-hosted ALTCHA captcha on registration, per-IP and per-account login limits, a 90-day sign-in history (IP and device) visible in settings, no ads or trackers.
- **AI agents via MCP** — connect Claude, Cursor, VS Code, OpenCode and other MCP clients over Streamable HTTP with OAuth 2.1 to read and manage your collection.
- **Interface** — eight languages (EN, DE, ES, FR, PL, RO, RU, UK), light/dark/system theme and reduced-motion preference synced to the account.
- **Open source** — AGPL-3.0, self-hosted with Docker or plain Node.js.

## Tech Stack

| Component | Technology | Description |
| :--- | :--- | :--- |
| **Frontend** | [Vue 3](https://vuejs.org/) | Composition API, Vue Router and Pinia |
| **Build** | [Vite](https://vitejs.dev/) | Client bundle and prerendered landing pages |
| **Backend** | [Fastify](https://fastify.dev/) | REST API, JWT auth and OpenAPI docs |
| **Database** | [PostgreSQL](https://www.postgresql.org/) | Relational storage via [Drizzle ORM](https://orm.drizzle.team/) |
| **UI** | [Naive UI](https://www.naiveui.com/) | Component library and theming |
| **AI agents** | [MCP](https://modelcontextprotocol.io/) | Remote Streamable HTTP server with OAuth 2.1 via `@modelcontextprotocol/server` |
| **Runtime** | Node.js >= 20 | Backend, build scripts and static server |

## Project Structure

```text
listify/
├── api/                      # Fastify backend
│   ├── drizzle/              # SQL migrations
│   ├── scripts/              # Migration wrapper and demo seeding
│   └── src/
│       ├── config/           # Environment and OAuth/MCP configuration
│       ├── db/               # Database client, schema and migrate script
│       ├── mcp/              # MCP endpoint, auth and tools
│       ├── middleware/       # Auth and request hooks
│       ├── plugins/          # Fastify plugins (i18n, public CORS)
│       ├── routes/           # REST and OAuth endpoints
│       └── services/         # Business logic, OAuth, external search and imports
├── cabinet/                  # Application HTML entry (/cabinet/)
├── public/                   # Static assets for the landing page
├── scripts/                  # Prerender, CSS optimisation and checks
├── src/                      # Vue 3 frontend
│   ├── api/                  # API client
│   ├── components/           # Shared UI components
│   ├── features/             # Feature modules (auth, records, settings, public, agent, oauth)
│   ├── i18n/                 # Eight locale catalogs
│   ├── landing/              # Prerendered landing page
│   ├── router/               # Vue Router routes
│   ├── stores/               # Pinia stores
│   └── views/                # Page-level components
├── index.html                # Landing page entry
├── server.mjs                # Production static server for dist/
├── site.config.mjs           # Public site URL used by the build
└── package.json              # Root scripts and dependencies
```

## Getting Started

### Prerequisites

- **Node.js** >= 20.0.0
- **npm** >= 9.0.0
- **PostgreSQL** 16 (local, Docker, or any hosted instance)
- **Docker** with the Compose plugin for the recommended quick start

### Installation

```bash
git clone https://github.com/nightrunner91/listify.git
cd listify
npm install
cd api && npm install && cd ..
cp api/.env.example api/.env
```

Then edit `api/.env` before the first launch. At minimum set `PORT`, `DATABASE_URL`, both JWT secrets and `COOKIE_SECRET`; see [Configuration](#configuration) for the full list and generation commands.

### Quick Start

**Docker Compose (recommended).** Edit `api/.env` first and set `PORT=3001` so the API matches the published host port. Compose overrides `DATABASE_URL` to reach the bundled PostgreSQL container, starts the database, applies migrations and runs both dev servers with hot reload.

```bash
docker compose up --build
```

| Service | URL |
| :--- | :--- |
| Frontend | http://localhost:5173 |
| API | http://localhost:3001 |
| Swagger UI | http://localhost:3001/api/docs |
| PostgreSQL | `localhost:5433` |

Useful commands:

```bash
docker compose up -d --build   # start in the background
docker compose logs -f         # follow logs
docker compose down            # stop (database data is preserved)
docker compose down -v         # stop and delete the database volume
```

> [!NOTE]
> After changing `package.json` in the root or in `api/`, rebuild the images with `docker compose up -d --build`.

**Manual setup.** Create an empty PostgreSQL database, then set in `api/.env`:

```env
PORT=3001
DATABASE_URL=postgresql://listify:listify_secret@localhost:5432/listify
```

Generate the secrets as shown in [Environment Variables](#environment-variables), apply the existing migrations once, and start both servers in separate terminals:

```bash
# Terminal 1 — API (migrations first)
cd api
npm run db:migrate
npm run dev

# Terminal 2 — frontend
npm run dev
```

The frontend dev server expects the API at `http://localhost:3001`. The landing page is served at `/` and the application at `/cabinet/`.

## Usage

Create an account at `/cabinet/#/register` or sign in with Google when it is configured. After login, add titles to any of the seven categories from the cabinet, rate and mark them, and group extras into custom lists. Appearance settings under `/cabinet/#/settings/appearance` control theme, language and animation preferences.

**Login history and privacy.** Successful password and Google sign-ins are recorded with the time, client IP address (taken from the proxy-aware `request.ip`), source and a truncated User-Agent header. The server keeps these events for 90 days and purges older rows automatically; the latest 20 are shown only to the account owner under `Settings → Privacy → Login history`. IP addresses and device details are personal data used solely for this account-security view and are never shown on public pages or shared with third parties. Login attempts are limited per IP (20 per 15 minutes) and per account (5 failed attempts lock that account for 15 minutes, so a shared NAT address does not block other accounts).

**Import from other services.** Open `Settings → Import → From other services` and pick one of 12 sources: IMDb, Letterboxd and MyShows (films and TV); Steam, HowLongToBeat and MyVideoGameList (games); MyAnimeList and Shikimori (anime and manga); Goodreads and The StoryGraph (books); Spotify and Apple Music (music). Provide the service export file or a public profile, review the preview and confirm. Existing records stay, duplicates by normalized title are skipped, and uploaded files are parsed in memory (10 MB limit). External IDs and tokens are not stored.

**Public pages.** A profile stays private until you enable it. When public, choose which categories and custom lists are visible; open profiles have clean, shareable URLs under `/u/<handle>` and are listed in the `/collections` directory. These public pages are served with server-rendered title, description, Open Graph/Twitter cards and JSON-LD, and public profiles are added to `sitemap.xml`. Native export/import of the complete Listify collection is available as JSON or CSV under `Settings → Export` and `Settings → Import`.

## Configuration

All backend settings live in `api/.env`; the frontend uses `VITE_API_URL` only at build time. Copy the example file and fill in values:

```bash
cp api/.env.example api/.env
node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"  # JWT secrets
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"  # cookie / altcha secret
```

### Environment Variables

| Variable | Required | Description |
| :--- | :--- | :--- |
| `NODE_ENV` | yes | `development` or `production`. Production enables secure cookies and disables Swagger by default. |
| `PORT` | yes | API port. Use `3001` for local development and the Docker Compose setup. |
| `DATABASE_URL` | yes | PostgreSQL connection string. Inside Compose it is overridden to `…@db:5432/listify`. |
| `JWT_ACCESS_SECRET` | yes | Random 64-byte hex secret for access tokens. |
| `JWT_REFRESH_SECRET` | yes | Random 64-byte hex secret for refresh tokens. |
| `JWT_ACCESS_EXPIRES_IN` | no | Access token lifetime, default `15m`. |
| `JWT_REFRESH_EXPIRES_IN` | no | Refresh token and refresh cookie lifetime, default `30d`. |
| `COOKIE_SECRET` | yes | Random 32-byte hex secret used to sign cookies. |
| `FRONTEND_ORIGINS` | production | Comma-separated allowed frontend origins for CORS. |
| `FRONTEND_URL` | no | Public cabinet origin used after Google sign-in and for the OAuth consent screen redirect. |
| `API_PUBLIC_URL` | production | Public HTTPS origin of the API. Required in production; the MCP endpoint is `${API_PUBLIC_URL}/mcp` and the OAuth issuer is `${API_PUBLIC_URL}`. Dev default `http://localhost:3001`. |
| `MCP_ALLOWED_ORIGINS` | no | Comma-separated browser origins allowed to call `/mcp` and public OAuth endpoints, or `*` (default) to allow any origin. Requests without an `Origin` header are always allowed. |
| `RAWG_API_KEY` | no | Games search via RAWG. Without it games autocompletion returns no results. |
| `TMDB_API_KEY` | no | Films and TV search via TMDB. |
| `STEAM_API_KEY` | no | Enables Steam library import. Requires public Steam profile and Game details. |
| `ALTCHA_HMAC_SECRET` | no | Random 32-byte hex secret. Enables self-hosted ALTCHA captcha on registration; leave empty to disable. |
| `GOOGLE_CLIENT_ID` | no | Google OAuth client ID. Together with the secret enables Google sign-in. |
| `GOOGLE_CLIENT_SECRET` | no | Google OAuth client secret. |
| `GOOGLE_OAUTH_REDIRECT_URI` | no | OAuth callback, e.g. `http://localhost:3001/api/auth/google/callback` or `https://<api-host>/api/auth/google/callback`. |
| `SWAGGER_ENABLED` | no | `true` or `false`; defaults to enabled outside production. |

> [!NOTE]
> `GOOGLE_BOOKS_API_KEY` is present in `api/.env.example` but is not read by the current code; book search uses the iTunes Search API. Jikan (anime and manga) and iTunes (books and music) need no API keys.

The browser always calls `/api` on the cabinet origin. The frontend build variable `VITE_API_URL` sets the upstream API origin (for example `https://api.example.com`) that `server.mjs` proxies `/api` to, keeping the httpOnly refresh cookie first-party. Set `API_URL` at runtime to override the baked origin. If `dist/` is served by a static host instead, configure the same `/api` rewrite there; direct cross-site API calls with cookies are blocked by modern browsers. The public site URL used for canonical links, Open Graph, `robots.txt` and `sitemap.xml` is defined in `site.config.mjs`.

## How It Works

The frontend is a Vue 3 single-page application built by Vite; the landing page is prerendered per locale at build time, the cabinet uses hash routing under `/cabinet/`, and the public profile and directory routes (`/u/<handle>`, `/collections`) use clean URLs with server-rendered metadata. The Fastify API stores users, records, custom lists, activities and appearance preferences in PostgreSQL through Drizzle ORM. Authentication uses short-lived JWT access tokens and an httpOnly refresh cookie that is rotated on refresh.

External metadata search is proxied through the API: RAWG for games, TMDB for films and TV, Jikan for anime and manga, and the iTunes Search API for books and music. External imports follow the same preview-then-commit flow: the server parses a file or reads a public profile in memory, returns normalized preview entries with duplicates marked, and only inserts records after confirmation in a transaction.

The same Fastify process serves the remote MCP endpoint at `/mcp`; OAuth clients, grants, authorization codes and hashed access and refresh tokens are stored in PostgreSQL through Drizzle ORM.

## API Reference

Interactive OpenAPI documentation is served by the API when `NODE_ENV` is not `production` or when `SWAGGER_ENABLED=true`:

| URL | Description |
| :--- | :--- |
| `/api/docs` | Swagger UI |
| `/api/docs/json` | Raw OpenAPI 3 document |

To call protected endpoints, log in with `POST /api/auth/login` (or register), copy `accessToken` from the response, click **Authorize** in Swagger UI and paste the token. Protected routes expect `Authorization: Bearer <token>`. The refresh endpoint `POST /api/auth/refresh` reads the httpOnly refresh cookie and rotates it; the refresh token is never returned in a response body.

## AI agents / MCP

Listify ships a remote [Model Context Protocol](https://modelcontextprotocol.io/) (MCP) server over Streamable HTTP at `https://<api-host>/mcp`. Agents such as Claude, Cursor, VS Code, Codex, OpenCode, Gemini CLI and ChatGPT can read and manage your collection after you approve access through OAuth 2.1. The API is both the MCP resource server and its authorization server; no separate service or static API token is needed.

### Connecting an agent

1. Sign in to the cabinet and open **Settings → MCP** (`/cabinet/#/settings/mcp`). The page shows the MCP endpoint URL (`http://localhost:3001/mcp` in local development or `https://<api-host>/mcp` in production) and copyable setup instructions for each supported client.
2. Add a remote MCP server named `listify` using the Streamable HTTP transport. For clients that accept a generic JSON config:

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

3. Complete sign-in and consent in the browser. The client discovers the OAuth server from `/.well-known/oauth-protected-resource` and `/.well-known/oauth-authorization-server`, redirects to Listify, and asks you to approve the requested scopes. If you are not signed in, Listify returns you to the consent screen after login.
4. Return to **Settings → MCP** to review connected agents, their permissions and last activity, or revoke access.

> [!NOTE]
> ChatGPT custom MCP connectors require a public HTTPS endpoint and a Business, Enterprise or Edu workspace. In production `API_PUBLIC_URL` must be the public HTTPS origin of the API; it is validated on startup.

### Tools and scopes

| Scope | Access |
| :--- | :--- |
| `read` | Read records, collection statistics and external catalog search. |
| `write` | Create, update and delete records. Always paired with `read`. |

New connections request both `read` and `write`, and the consent screen lists both. A `read`-only token is issued only when a client explicitly requests `scope=read`; a request for `write` without `read` is rejected.

| Tool | Scope | Description |
| :--- | :--- | :--- |
| `list_records` | `read` | List records, optionally filtered by category (default 50, maximum 200). |
| `get_record` | `read` | Get one record by UUID. |
| `search_records` | `read` | Search record titles by case-insensitive substring, optionally within one category (up to 50 matches). |
| `get_collection_stats` | `read` | Return total record count and per-category count, average score and liked count. |
| `search_external` | `read` | Search RAWG, TMDB, Jikan or iTunes for a title in a category. |
| `create_record` | `write` | Create a record with category, title, label and optional score, liked flag, season and episode. |
| `update_record` | `write` | Update fields of an existing record by UUID; at least one field is required. |
| `delete_record` | `write` | Permanently delete a record by exact UUID and return the deleted record. |

MCP tools cover records, collection statistics and external metadata search only. Custom lists, activities, account settings and import/export are not exposed through MCP.

### Security and revocation

OAuth 2.1 uses public clients with PKCE S256 and opaque tokens stored as SHA-256 hashes. Access tokens live for 1 hour, refresh tokens for 30 days, and authorization codes for 5 minutes. Refresh tokens rotate on every use; reusing an old refresh token revokes the whole grant. Clients register through Client ID Metadata Documents (CIMD) or dynamic client registration (RFC 7591).

- **Consent:** every connection opens the Listify consent screen, which shows the client name, requested scopes and redirect host. Denying returns `access_denied` to the client.
- **Revocation:** **Settings → MCP → Connected agents → Revoke** revokes the grant and all of its access and refresh tokens immediately. Reconnecting with a changed scope set also invalidates tokens issued under the previous scopes.
- **Browser origins:** `/mcp` and the public OAuth endpoints use CORS without cookies and accept `Authorization: Bearer` only. `MCP_ALLOWED_ORIGINS` limits browser origins when set to an allowlist; requests without an `Origin` header (server-to-server clients) are always allowed.
- **Discovery and endpoints:** `GET /.well-known/oauth-protected-resource`, `GET /.well-known/oauth-protected-resource/mcp` and `GET /.well-known/oauth-authorization-server` publish metadata; `/api/oauth/authorize`, `/api/oauth/token`, `/api/oauth/revoke`, `/api/oauth/register`, `/api/oauth/consent/:requestId` and `/api/oauth/grants` implement the flow. `GET /api/oauth/grants` and `DELETE /api/oauth/grants/:id` require cabinet JWT authentication.

## Deployment

The repository ships a development Compose stack; for production run the API and the built frontend as two Node.js services (or put them behind one reverse proxy) with a managed PostgreSQL instance. Set environment variables in your hosting panel — production processes read them from the environment, not from `api/.env`. If the API sits behind a reverse proxy, route `/mcp`, `/.well-known/*` and `/api/oauth/*` to the API on the same `API_PUBLIC_URL` origin.

1. Provision PostgreSQL and set `DATABASE_URL`, `NODE_ENV=production`, `PORT`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `COOKIE_SECRET`, `FRONTEND_ORIGINS`, `FRONTEND_URL` and the HTTPS `API_PUBLIC_URL` for the API.
2. Install API dependencies, apply migrations and start the server:

```bash
cd api
npm ci --omit=dev
npm run db:migrate:prod
npm run start:prod
```

3. Set `SITE_URL` in `site.config.mjs` to your public site origin, then build and serve the frontend. `VITE_API_URL` is baked in at build time as the upstream for the `/api` proxy, so set it before `npm run build` when the API is on another origin (or set `API_URL` at runtime):

```bash
npm ci
VITE_API_URL=https://api.example.com npm run build
PORT=8080 npm start
```

`npm start` runs `server.mjs`, which serves `dist/` with proper 404s, cache headers and gzip and proxies `/api` to the API origin. A static host can serve `dist/` instead if it provides the same `/api` reverse proxy.

4. If Google sign-in is enabled, add the production callback URI (`https://<api-host>/api/auth/google/callback`) to the Google OAuth client and set `GOOGLE_OAUTH_REDIRECT_URI` and `FRONTEND_URL`. Production cookies require HTTPS and `FRONTEND_ORIGINS` must contain the exact frontend origin.
5. For optional metadata features add `RAWG_API_KEY`, `TMDB_API_KEY`, `STEAM_API_KEY` or `ALTCHA_HMAC_SECRET`. To seed demo accounts in production, run the seeding script from `api/` (see `api/scripts/seed-demo-users.js`).

## Development

```bash
npm run dev          # Vite dev server with hot reload
npm run build        # checks, client build, prerender and CSS optimisation
npm run analyze      # bundle treemap at scratch/bundle-stats.html
npm run lint         # ESLint with autofix
npm run preview      # serve the production build locally
```

Backend development:

```bash
cd api
npm run dev          # Fastify with --watch
npm run db:generate  # generate a migration after editing src/db/schema.js
npm run db:migrate   # apply migrations
npm run db:studio    # Drizzle Studio
```

### Running Tests

```bash
cd api && npm test
```

The API test suite uses Node's built-in test runner and expects `api/.env` to exist.

## Contributing

1. Fork the project.
2. Create a feature branch: `git checkout -b feature/AmazingFeature`.
3. Commit your changes: `git commit -m 'Add some AmazingFeature'`.
4. Push the branch: `git push origin feature/AmazingFeature`.
5. Open a pull request.

## License

Distributed under the GNU Affero General Public License v3.0. See [LICENSE](LICENSE) for more information.

---

<p align="center">
  Built with ❤ by <a href="https://t.me/nightrunner91">nightrunner91</a>
</p>
