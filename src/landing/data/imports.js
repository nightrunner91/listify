/* The twelve external services Listify can import from, grouped by shelf.

   Logos are the services' own marks, copied from src/assets/services so the prerendered page can
   link them from /assets/services. `added`, `skipped` and the four rows are one fixed example
   preview per source: the landing is static, the real numbers are read from the user's own library
   in /settings/import. Status keys resolve through store.labels in the page's i18n catalogs. */

export const importGroups = [
  {
    slug: 'games',
    key: 'landing.imports.groups.games',
    icon: 'i-games',
    colour: 'var(--c-games)',
    sources: [
      {
        id: 'steam',
        name: 'Steam',
        logo: '/assets/services/steam.png',
        colour: 'var(--c-games)',
        category: 'games',
        added: 42,
        skipped: 3,
        rows: [
          {
            title: 'Hollow Knight',
            status: 'completed' 
          },
          {
            title: 'Hades',
            status: 'playing_now' 
          },
          {
            title: 'Celeste',
            status: 'completed' 
          },
          {
            title: 'Stardew Valley',
            status: 'completed' 
          },
        ],
      },
      {
        id: 'hltb',
        name: 'HowLongToBeat',
        logo: '/assets/services/hltb.png',
        colour: 'var(--c-games)',
        category: 'games',
        added: 17,
        skipped: 2,
        rows: [
          {
            title: 'Outer Wilds',
            status: 'completed' 
          },
          {
            title: 'Disco Elysium',
            status: 'playing_now' 
          },
          {
            title: 'Tunic',
            status: 'completed' 
          },
          {
            title: 'Return of the Obra Dinn',
            status: 'plan_to_play' 
          },
        ],
      },
      {
        id: 'mvgl',
        name: 'MyVideoGameList',
        logo: '/assets/services/mvgl.png',
        colour: 'var(--c-games)',
        category: 'games',
        added: 23,
        skipped: 1,
        rows: [
          {
            title: 'Hollow Knight',
            status: 'completed' 
          },
          {
            title: 'Hades',
            status: 'completed' 
          },
          {
            title: 'Celeste',
            status: 'completed' 
          },
          {
            title: 'Hollow Knight: Silksong',
            status: 'plan_to_play' 
          },
        ],
      },
    ],
  },
  {
    slug: 'films',
    key: 'landing.imports.groups.films',
    icon: 'i-films',
    colour: 'var(--c-films)',
    sources: [
      {
        id: 'imdb',
        name: 'IMDb',
        logo: '/assets/services/imdb.png',
        colour: 'var(--c-films)',
        category: 'films',
        added: 86,
        skipped: 5,
        rows: [
          {
            title: 'Severance',
            status: 'watched_all' 
          },
          {
            title: 'Dune: Part Two',
            status: 'watched' 
          },
          {
            title: 'Shōgun',
            status: 'watched_all' 
          },
          {
            title: 'Andor',
            status: 'plan_to_watch' 
          },
        ],
      },
      {
        id: 'letterboxd',
        name: 'Letterboxd',
        logo: '/assets/services/letterboxd.png',
        colour: 'var(--c-films)',
        category: 'films',
        added: 128,
        skipped: 4,
        rows: [
          {
            title: 'Dune: Part Two',
            status: 'watched' 
          },
          {
            title: 'Past Lives',
            status: 'watched' 
          },
          {
            title: 'The Zone of Interest',
            status: 'watched' 
          },
          {
            title: 'Perfect Days',
            status: 'plan_to_watch' 
          },
        ],
      },
      {
        id: 'myshows',
        name: 'MyShows',
        logo: '/assets/services/myshows.png',
        colour: 'var(--c-tvshows)',
        category: 'tvshows',
        added: 34,
        skipped: 2,
        rows: [
          {
            title: 'Severance',
            status: 'watching_now' 
          },
          {
            title: 'The Bear',
            status: 'watching_now' 
          },
          {
            title: 'Shōgun',
            status: 'watched_all' 
          },
          {
            title: 'Andor',
            status: 'plan_to_watch' 
          },
        ],
      },
    ],
  },
  {
    slug: 'anime',
    key: 'landing.imports.groups.anime',
    icon: 'i-anime',
    colour: 'var(--c-anime)',
    sources: [
      {
        id: 'mal',
        name: 'MyAnimeList',
        logo: '/assets/services/mal.png',
        colour: 'var(--c-anime)',
        category: 'anime',
        added: 74,
        skipped: 6,
        rows: [
          {
            title: 'Frieren',
            status: 'watching_now' 
          },
          {
            title: 'Berserk',
            status: 'read' 
          },
          {
            title: 'Chainsaw Man',
            status: 'watching_now' 
          },
          {
            title: 'Vinland Saga',
            status: 'plan_to_watch' 
          },
        ],
      },
      {
        id: 'shikimori',
        name: 'Shikimori',
        logo: '/assets/services/shikimori.png',
        colour: 'var(--c-anime)',
        category: 'anime',
        added: 58,
        skipped: 3,
        rows: [
          {
            title: 'Frieren',
            status: 'watching_now' 
          },
          {
            title: 'Steins;Gate',
            status: 'watched_all' 
          },
          {
            title: 'Berserk',
            status: 'read' 
          },
          {
            title: 'Solo Leveling',
            status: 'watching_now' 
          },
        ],
      },
    ],
  },
  {
    slug: 'books',
    key: 'landing.imports.groups.books',
    icon: 'i-books',
    colour: 'var(--c-books)',
    sources: [
      {
        id: 'goodreads',
        name: 'Goodreads',
        logo: '/assets/services/goodreads.png',
        colour: 'var(--c-books)',
        category: 'books',
        added: 53,
        skipped: 2,
        rows: [
          {
            title: 'Piranesi',
            status: 'read' 
          },
          {
            title: 'Stoner',
            status: 'read' 
          },
          {
            title: 'Braiding Sweetgrass',
            status: 'read' 
          },
          {
            title: 'Gilead',
            status: 'read_now' 
          },
        ],
      },
      {
        id: 'storygraph',
        name: 'The StoryGraph',
        logo: '/assets/services/storygraph.png',
        colour: 'var(--c-books)',
        category: 'books',
        added: 41,
        skipped: 1,
        rows: [
          {
            title: 'Piranesi',
            status: 'read' 
          },
          {
            title: 'The Left Hand of Darkness',
            status: 'read' 
          },
          {
            title: 'Braiding Sweetgrass',
            status: 'read' 
          },
          {
            title: 'The Dispossessed',
            status: 'plan_to_read' 
          },
        ],
      },
    ],
  },
  {
    slug: 'music',
    key: 'landing.imports.groups.music',
    icon: 'i-music',
    colour: 'var(--c-music)',
    sources: [
      {
        id: 'spotify',
        name: 'Spotify',
        logo: '/assets/services/spotify.png',
        colour: 'var(--c-music)',
        category: 'music',
        added: 312,
        skipped: 9,
        rows: [
          {
            title: 'Blonde - Frank Ocean',
            status: 'on_repeat' 
          },
          {
            title: 'In Rainbows - Radiohead',
            status: 'on_repeat' 
          },
          {
            title: 'SOS - SZA',
            status: 'on_repeat' 
          },
          {
            title: 'Renaissance - Beyoncé',
            status: 'on_repeat' 
          },
        ],
      },
      {
        id: 'apple_music',
        name: 'Apple Music',
        logo: '/assets/services/apple-music.png',
        colour: 'var(--c-music)',
        category: 'music',
        added: 197,
        skipped: 4,
        rows: [
          {
            title: 'Blue - Joni Mitchell',
            status: 'on_repeat' 
          },
          {
            title: 'Rumours - Fleetwood Mac',
            status: 'listened_all' 
          },
          {
            title: 'Abbey Road - The Beatles',
            status: 'listened_all' 
          },
          {
            title: 'Back to Black - Amy Winehouse',
            status: 'on_repeat' 
          },
        ],
      },
    ],
  },
]

/* Flat lookup the preview reads: each source with the shelf it belongs to. */
export const importSources = importGroups.flatMap(group =>
  group.sources.map(source => ({
    ...source,
    groupKey: group.key,
    groupIcon: group.icon,
  })),
)

export const DEFAULT_IMPORT_SOURCE = 'steam'
