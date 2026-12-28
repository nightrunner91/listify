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
  <img src="https://img.shields.io/badge/Version-1.7.0-blue?style=for-the-badge" alt="Version">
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
- **Privacy and accounts** — email/password login, optional Google sign-in, optional self-hosted ALTCHA captcha on registration, no ads or trackers.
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
| **Runtime** | Node.js >= 20 | Backend, build scripts and static server |

## Project Structure

```text
listify/
├── api/                      # Fastify backend
│   ├── drizzle/              # SQL migrations
│   ├── scripts/              # Migration wrapper and demo seeding
│   └── src/
│       ├── db/               # Database client, schema and migrate script
│       ├── middleware/       # Auth and request hooks
│       ├── plugins/          # Fastify plugins (i18n)
│       ├── routes/           # REST endpoints
│       └── services/         # Business logic, external search and imports
├── cabinet/                  # Application HTML entry (/cabinet/)
├── public/                   # Static assets for the landing page
├── scripts/                  # Prerender, CSS optimisation and checks
├── src/                      # Vue 3 frontend
│   ├── api/                  # API client
│   ├── components/           # Shared UI components
│   ├── features/             # Feature modules (auth, records, settings, public)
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

**Import from other services.** Open `Settings → Import → From other services` and pick one of 12 sources: IMDb, Letterboxd and MyShows (films and TV); Steam, HowLongToBeat and MyVideoGameList (games); MyAnimeList and Shikimori (anime and manga); Goodreads and The StoryGraph (books); Spotify and Apple Music (music). Provide the service export file or a public profile, review the preview and confirm. Existing records stay, duplicates by normalized title are skipped, and uploaded files are parsed in memory (10 MB limit). External IDs and tokens are not stored.

**Public pages.** A profile stays private until you enable it. When public, choose which categories and custom lists are visible; open profiles are listed in the `/collections` directory. Native export/import of the complete Listify collection is available as JSON or CSV under `Settings → Export` and `Settings → Import`.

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
| `JWT_REFRESH_EXPIRES_IN` | no | Refresh token lifetime, default `30d` (the example uses `1y`). |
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

The frontend build variable `VITE_API_URL` sets the API origin (for example `https://api.example.com`). If omitted, the cabinet calls `/api` on the same origin. The public site URL used for canonical links, Open Graph, `robots.txt` and `sitemap.xml` is defined in `site.config.mjs`.

## How It Works

The frontend is a Vue 3 single-page application built by Vite; the landing page is prerendered per locale at build time, and the cabinet uses hash routing under `/cabinet/`. The Fastify API stores users, records, custom lists, activities and appearance preferences in PostgreSQL through Drizzle ORM. Authentication uses short-lived JWT access tokens and an httpOnly refresh cookie that is rotated on refresh.

External metadata search is proxied through the API: RAWG for games, TMDB for films and TV, Jikan for anime and manga, and the iTunes Search API for books and music. External imports follow the same preview-then-commit flow: the server parses a file or reads a public profile in memory, returns normalized preview entries with duplicates marked, and only inserts records after confirmation in a transaction.

## API Reference

Interactive OpenAPI documentation is served by the API when `NODE_ENV` is not `production` or when `SWAGGER_ENABLED=true`:

| URL | Description |
| :--- | :--- |
| `/api/docs` | Swagger UI |
| `/api/docs/json` | Raw OpenAPI 3 document |

To call protected endpoints, log in with `POST /api/auth/login` (or register), copy `accessToken` from the response, click **Authorize** in Swagger UI and paste the token. Protected routes expect `Authorization: Bearer <token>`. The refresh endpoint `POST /api/auth/refresh` uses the refresh cookie when called from the same origin, or accepts `refreshToken` in the request body.

## AI agents / MCP

Listify exposes a remote MCP server over Streamable HTTP at `https://<api-host>/mcp` with OAuth 2.1 (PKCE S256, public clients, CIMD and dynamic client registration). Open **Settings → MCP** (`/settings/mcp`) in the cabinet to copy the endpoint URL, follow the client instructions and manage connected agents.

Clients such as Claude, Cursor, VS Code and OpenCode discover the OAuth server automatically, open the Listify sign-in and consent screen, and receive a token bound to that endpoint and your account.

- **Scopes:** `read` and `write` (write also allows deleting records). New connections request both scopes, and consent lists both; tokens limited to `read` can be issued only when a client explicitly asks for `read`.
- **Tools:** `list_records`, `get_record`, `search_records`, `get_collection_stats`, `search_external` (read); `create_record`, `update_record`, `delete_record` (write).
- **Revocation:** **Settings → MCP → Connected agents → Revoke** cancels access immediately; refresh tokens rotate on use and reuse revokes the whole grant.

## Deployment

The repository ships a development Compose stack; for production run the API and the built frontend as two Node.js services (or put them behind one reverse proxy) with a managed PostgreSQL instance. Set environment variables in your hosting panel — production processes read them from the environment, not from `api/.env`.

1. Provision PostgreSQL and set `DATABASE_URL`, `NODE_ENV=production`, `PORT`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `COOKIE_SECRET`, `FRONTEND_ORIGINS`, `FRONTEND_URL` and the HTTPS `API_PUBLIC_URL` for the API.
2. Install API dependencies, apply migrations and start the server:

```bash
cd api
npm ci --omit=dev
npm run db:migrate:prod
npm run start:prod
```

3. Set `SITE_URL` in `site.config.mjs` to your public site origin, then build and serve the frontend. `VITE_API_URL` is baked in at build time, so set it before `npm run build` when the API is on another origin:

```bash
npm ci
VITE_API_URL=https://api.example.com npm run build
PORT=8080 npm start
```

`npm start` runs `server.mjs`, which serves `dist/` with proper 404s, cache headers and gzip. Any static host can serve `dist/` instead.

4. If Google sign-in is enabled, add the production callback URI (`https://<api-host>/api/auth/google/callback`) to the Google OAuth client and set `GOOGLE_OAUTH_REDIRECT_URI` and `FRONTEND_URL`. Production cookies require HTTPS and `FRONTEND_ORIGINS` must contain the exact frontend origin.
5. For optional metadata features add `RAWG_API_KEY`, `TMDB_API_KEY`, `STEAM_API_KEY` or `ALTCHA_HMAC_SECRET`. To seed demo accounts in production, run the seeding script from `api/` (see `api/scripts/seed-demo-users.js`).

## Development

```bash
npm run dev          # Vite dev server with hot reload
npm run build        # checks, client build, prerender and CSS optimisation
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
