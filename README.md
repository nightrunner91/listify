# <p align="center">Listify</p>

<p align="center">
  <strong>Your personal media collection. Always accessible, entirely yours.</strong>
</p>

<p align="center">
  <img src="public/listify-preview.png" alt="Listify Preview">
</p>

<p align="center">
  <strong><img src="https://flagcdn.com/w20/us.png" width="20"> English</strong> | <a href="README.ru.md"><img src="https://flagcdn.com/w20/ru.png" width="20"> Russian</a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Version-1.6.0-blue?style=for-the-badge" alt="Version">
  <img src="https://img.shields.io/badge/License-AGPL--3.0-green?style=for-the-badge" alt="License">
  <img src="https://img.shields.io/badge/Node.js-%3E%3D20.0.0-6da55f?style=for-the-badge&logo=node.js" alt="Node Version">
  <img src="https://img.shields.io/badge/Vue-3.2.47-4fc08d?style=for-the-badge&logo=vue.js" alt="Vue Version">
  <img src="https://img.shields.io/badge/Fastify-5.3.3-000000?style=for-the-badge&logo=fastify" alt="Fastify">
  <img src="https://img.shields.io/badge/PostgreSQL-16-4169e1?style=for-the-badge&logo=postgresql" alt="PostgreSQL">
  <img src="https://img.shields.io/badge/Drizzle--ORM-0.43.1-c5f74f?style=for-the-badge&logo=drizzle" alt="Drizzle ORM">
</p>

---

## What is it?

**Listify** is a sleek, modern media tracker designed for those who want to keep their collections organized without the clutter of social features or ads. Whether you're logging games, movies, books, or anything in between, Listify provides an intuitive and fast UI to manage your personal library.

Built from the ground up as the successor to [Nightlist](https://github.com/nightrunner91/nightlist), it leverages **Vue 3**, **Fastify**, and **PostgreSQL** to deliver a fast, secure, and highly customizable experience.

## Key Features

- **Create & Manage Lists** — Organize games, TV shows, films, anime, manga, books, and music.
- **Share Your Collections** — Personalized public profiles for your library.
- **Intuitive UI** — Lightweight design powered by Naive UI.
- **Data Sovereignty** — Full export/import capabilities, no lock-in.
- **Privacy Focused** — No ads, no trackers, and no third-party data sharing.
- **High Performance** — Lightning fast, optimized Vue 3 / Vite and a lightweight Fastify backend.
- **Open-source** — Inspect, fork, or self-host the entire project.
- **Multi-Language Support** — EN, DE, ES, FR, PL, RO, RU, UK.

## Tech Stack

| Component | Technology | Description |
| :--- | :--- | :--- |
| **Frontend** | [Vue 3](https://vuejs.org/) | Composition API & Script Setup |
| **Backend** | [Fastify](https://fastify.dev/) | High-performance Node.js framework |
| **Database** | [PostgreSQL](https://www.postgresql.org/) | Relational database via [Drizzle ORM](https://orm.drizzle.team/) |
| **Styling** | [Naive UI](https://www.naiveui.com/) | Curated component library & design system |
| **State** | [Pinia](https://pinia.vuejs.org/) | Modern Vue store management |
| **Build** | [Vite](https://vitejs.dev/) | Next-generation frontend tooling |

## External Data Sources

Listify integrates with several high-quality external APIs to provide instant autocompletion and rich metadata for your collections:

- **[RAWG API](https://rawg.io/apidocs)**: The primary source for the **Games** category.
- **[TMDB API](https://www.themoviedb.org/documentation/api)**: Powers discovery for **TV Shows** and **Films**.
- **[Jikan API](https://jikan.moe/)**: A free, open-source API for the MyAnimeList DB, used for **Anime** and **Manga**.
- **[iTunes API](https://developer.apple.com/library/archive/documentation/AudioVideo/Conceptual/iTuneSearchAPI/index.html)**: Provides a reliable catalog for **Books** and **Music**.

> [!IMPORTANT]
> Some providers (RAWG, TMDB) require an API key. If you're hosting your own application ensure these are correctly configured in your `api/.env` file to enable autocompletion features.

## Importing Your Collection

Settings (`/settings/import` → *From other services*) can migrate an existing collection once, after a mandatory preview:

- **Steam** — enter a public profile URL, SteamID64 or vanity name. The API uses the server-side `STEAM_API_KEY` to call `GetOwnedGames` and `GetRecentlyPlayedGames`: owned games become *Completed*, games played in the last two weeks become *Playing Now*. Playtime and `rtime_last_played` are not imported. The Steam profile and *Game details* must be public; otherwise the UI returns a clear privacy error and a retry button. Without `STEAM_API_KEY` the endpoint reports `STEAM_NOT_CONFIGURED`.
- **Letterboxd** — upload the ZIP from *Settings → Data → Export your data*. The server reads `watched.csv`, `ratings.csv`, `watchlist.csv` and `likes/films.csv` in memory (10 MB ZIP / 50 MB unpacked limits). Ratings 0.5–5 map directly to Listify's 0–5 scale with half points preserved, likes become favourites and the watchlist becomes *Plan to Watch*; diary, reviews and dates are ignored.
- **MyAnimeList** — upload an Anime List or Manga List export (`.xml.gz` or plain `.xml`) from `myanimelist.net/panel.php?go=export`. The server decompresses and parses the export in memory (10 MB file / 50 MB unpacked limits). MAL statuses map directly to Listify labels and `my_score` 0–10 is halved to Listify's 0–5 record score, keeping half points; anime and manga are exported separately, so upload the second file after the first import. Watched episodes and read chapters are not transferred, and titles have no year suffix.
- **IMDb** — upload a ratings or watchlist CSV export from *Your Ratings* or *Watchlist* (Export → CSV). The server parses the CSV in memory (10 MB limit): movies and TV movies become films, TV series and mini-series become TV shows, and ratings 1–10 are halved to Listify's 0–5 record score, keeping half points. Ratings become *Watched* / *Watched All* and the watchlist becomes *Plan to Watch*; episodes, video games and other title types are skipped. Titles use `Title (Year)` with the series start year, and the ratings and watchlist files are uploaded separately.
- **Shikimori** — upload an anime or manga list export (JSON or MAL-compatible XML, optionally gzipped) from *Profile settings → Anime and manga list → Export list*. The server parses the export in memory (10 MB file / 50 MB unpacked limits). Shikimori statuses map directly to Listify labels and `score` 0–10 is halved to Listify's 0–5 record score, keeping half points; the original title is used with the Russian title as a fallback. Anime and manga are exported separately, so upload the second file after the first import. Watched episodes and read chapters are not transferred.
- **HowLongToBeat** — upload the CSV from *My Games → Options → Manage Game Lists → Export Games List → All Playthrough Data*. The server parses the CSV in memory (10 MB limit): the Playing list becomes *Playing Now*, Backlog becomes *Plan to Play*, Replay and Completed become *Completed*, Retired becomes *Dropped*, and Stalled/Blocked become *On Hold*. The `Review` score 0–100 is converted to 0–5, keeping half points, repeated playthrough rows are collapsed into one record per title, and playtime, platforms, dates and notes are ignored. Titles have no year suffix.
- **MyVideoGameList** — upload the complete game list export as CSV or JSON from your MyVideoGameList account. The server parses the file in memory (10 MB limit): Playing and Continuously Playing become *Playing Now*, Replay and Completed become *Completed*, On Hold stays *On Hold*, Dropped becomes *Dropped*, and Plan to Play becomes *Plan to Play*. Ratings 1–10 are halved to Listify's 0–5 scale with half points preserved; repeated platform rows are collapsed into one record per title with the strongest status and highest rating. Platforms, ownership, priority, dates, notes, favourites and wishlists are not transferred, and titles have no year suffix.
- **MyShows** — enter a public profile URL or login. The server calls the public MyShows JSON-RPC API without OAuth or an API key: `watching` becomes *Watching Now*, `later` becomes *Plan to Watch*, `finished` becomes *Watched All* and `cancelled` becomes *Dropped*; watched movies become *Watched* and unwatched movies become *Plan to Watch*. Ratings 1–5, including halves, map directly to Listify's 0–5 score, and titles use `Title (Year)`. Profile privacy, episode progress, dates, rewatches and favourites are not transferred; the profile must be public.

- **StoryGraph** — upload the CSV from *Manage Account → Manage Your Data → Export StoryGraph Library*. The server parses the CSV in memory (10 MB limit): read, currently-reading, to-read and did-not-finish statuses map to Listify labels, quarter-star ratings 0.25–5 are rounded to the nearest half star on Listify's 0–5 scale, and titles use `Title - Authors` without a year because the export has no publication year. Reviews, moods, dates and tags are not transferred.

Existing records are kept and matching titles are skipped by normalized name within the category. External IDs, tokens and raw library responses are not stored. For production hosting, Steam Web API Terms require a privacy policy.

## Registration Protection

Registration can be protected by a self-hosted [ALTCHA](https://altcha.org/) proof-of-work captcha with an additional honeypot field. No third-party service, account or API key is involved: the widget and challenge verification are served by Listify itself. Set `ALTCHA_HMAC_SECRET` in `api/.env` (a random 32-byte hex string) to enable it; leave it empty to disable.

## Getting Started

### Prerequisites

- **Node.js** >= 20.0.0
- **npm** >= 9.0.0
- **PostgreSQL** (running locally or via Docker)

### Quick Start with Docker (Recommended)

Requires only Docker with the Compose plugin. Node.js and PostgreSQL are **not** needed on the host.

```bash
cp api/.env.example api/.env   # then fill in the secrets / API keys
docker compose up --build
```

| Service  | URL                     |
| :------- | :---------------------- |
| Frontend | http://localhost:5173   |
| API      | http://localhost:3001   |
| Swagger  | http://localhost:3001/api/docs |
| Postgres | `localhost:5433`        |

The API waits for Postgres and applies migrations automatically on every start. Source folders are bind-mounted, so hot reload works for both the frontend and the backend.

### API documentation (Swagger)

Interactive OpenAPI docs are served by the API itself:

| URL | What it is |
| :-- | :--------- |
| `/api/docs` | Swagger UI |
| `/api/docs/json` | Raw OpenAPI 3 document |

They are enabled automatically when `NODE_ENV` is not `production`. Override with `SWAGGER_ENABLED=true|false` in `api/.env`.

To call protected endpoints: log in with `POST /api/auth/login` (or register), copy `accessToken` from the response, click **Authorize** in the UI and paste the token. The token is kept across page reloads.

Routes that use the refresh cookie (`POST /api/auth/refresh`) work in Swagger only if the browser holds the cookie — that happens after a login/register request sent from the same origin (`http://localhost:3001`). For anything else, paste `refreshToken` into the request body.

The public landing page is served at `/`. The application and your collection live at `/cabinet/`; its routes stay in the hash (`/cabinet/#/start`, `/cabinet/#/register`), and old `/#/...` links redirect there.

```bash
docker compose up -d --build   # start in the background
docker compose logs -f         # follow logs
docker compose down            # stop (database data is preserved)
docker compose down -v         # stop and delete the database volume
```

> [!NOTE]
> After changing `package.json` in the root or in `api/`, rebuild the images: `docker compose up -d --build`.

### Manual Setup (without Docker)

The steps below run everything directly on the host.

### 1. Clone & Install

```bash
git clone https://github.com/nightrunner91/listify.git
cd listify
npm install
cd api && npm install && cd ..
```

### 2. Environment Setup

Create a `.env` file in the `api/` directory:

```bash
cp api/.env.example api/.env
```

Edit `api/.env` with your database credentials and secret keys.

### 3. Database Migration

```bash
cd api
npm run db:generate
npm run db:migrate
```

### 4. Run Development Servers

**Frontend:**
```bash
npm run dev
```

**Backend:**
```bash
cd api
npm run dev
npm run db:studio
```

## Project Structure

```text
.
├── api/                    # Backend (Node.js + Fastify)
│   ├── src/
│   │   ├── db/             # Database connection & Drizzle schemas
│   │   ├── routes/         # API endpoints (Auth, Records, Lists)
│   │   ├── plugins/        # Fastify plugins (i18n, Rate limit, etc.)
│   │   ├── middleware/     # Custom Fastify hooks
│   │   ├── services/       # Business logic layer
│   │   └── app.js          # Fastify application setup
│   └── drizzle/            # SQL migration files
│
├── src/                    # Frontend (Vue 3 + Vite)
│   ├── api/                # API client configuration
│   ├── components/         # Reusable UI components
│   ├── features/           # Feature-based components & logic
│   ├── i18n/               # Localization files
│   ├── router/             # Vue Router configuration
│   ├── stores/             # Pinia state management
│   ├── views/              # Main application pages
│   └── theme.config.js     # Naive UI theme overrides
├── public/                 # Static assets & favicon
└── package.json            # Root scripts & dependencies
```

## Contributing

Contributions are what make the open-source community such an amazing place to learn, inspire, and create. Any contributions you make are **greatly appreciated**.

1. Fork the Project
2. Create your Feature Branch (`git checkout -b feature/AmazingFeature`)
3. Commit your Changes (`git commit -m 'Add some AmazingFeature'`)
4. Push to the Branch (`git push origin feature/AmazingFeature`)
5. Open a Pull Request

## License

Distributed under the GNU Affero General Public License v3.0. See `LICENSE` for more information.

---

<p align="center">
  Built with ❤ by <a href="https://t.me/nightrunner91">nightrunner91</a>
</p>
