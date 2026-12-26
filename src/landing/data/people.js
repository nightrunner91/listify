/* The ten public profiles the landing shows in its two drifting rows.

   A snapshot of api/scripts/seed/personas.js, not a live fetch: the page is prerendered, so the
   numbers ship in the HTML and the rows never wait on the API. When a persona's records change in
   the seed, update the counts, the top three and the signature line here.

   `colour` is a token reference (the profile's own colour lives in 01-tokens.css); `top` carries
   category slugs and counts, and PersonCard resolves the slug to the app's label, icon and hue.
   The signatures are three titles from each shelf, picked to read as that person's taste. */

export const rowRight = [
  {
    handle: 'ivy_mochi',
    name: 'Ivy',
    colour: 'var(--u-ivy-mochi)',
    total: 37,
    top: [
      {
        slug: 'games',
        count: 20 
      },
      {
        slug: 'anime',
        count: 6 
      },
      {
        slug: 'tvshows',
        count: 5 
      },
    ],
    titles: 'Stardew Valley · Spiritfarer · Outer Wilds',
  },
  {
    handle: 'maratkzn',
    name: 'Marat',
    colour: 'var(--u-maratkzn)',
    total: 49,
    top: [
      {
        slug: 'films',
        count: 34 
      },
      {
        slug: 'music',
        count: 6 
      },
      {
        slug: 'books',
        count: 4 
      },
    ],
    titles: 'Videodrome · Possession · Cure',
  },
  {
    handle: 'fernbramble',
    name: 'Fern',
    colour: 'var(--u-fernbramble)',
    total: 41,
    top: [
      {
        slug: 'books',
        count: 24 
      },
      {
        slug: 'films',
        count: 10 
      },
      {
        slug: 'tvshows',
        count: 4 
      },
    ],
    titles: 'Stoner · Gilead · Braiding Sweetgrass',
  },
  {
    handle: 'kira_rewind',
    name: 'Kira',
    colour: 'var(--u-kira-rewind)',
    total: 44,
    top: [
      {
        slug: 'anime',
        count: 24 
      },
      {
        slug: 'manga',
        count: 10 
      },
      {
        slug: 'films',
        count: 5 
      },
    ],
    titles: 'Ping Pong · Millennium Actress · Perfect Blue',
  },
  {
    handle: 'dima_mp3',
    name: 'Dima',
    colour: 'var(--u-dima-mp3)',
    total: 297,
    top: [
      {
        slug: 'music',
        count: 243
      },
      {
        slug: 'films',
        count: 17
      },
      {
        slug: 'books',
        count: 15
      },
    ],
    titles: 'A Love Supreme · Bitches Brew · Songs in the Key of Life',
  },
]

export const rowLeft = [
  {
    handle: 'sooahlee',
    name: 'Soo-ah',
    colour: 'var(--u-sooahlee)',
    total: 47,
    top: [
      {
        slug: 'tvshows',
        count: 23 
      },
      {
        slug: 'manga',
        count: 10 
      },
      {
        slug: 'films',
        count: 6 
      },
    ],
    titles: 'My Mister · Reply 1988 · Hospital Playlist',
  },
  {
    handle: 'alex_plays_too',
    name: 'Alex',
    colour: 'var(--u-alex-plays-too)',
    total: 60,
    top: [
      {
        slug: 'games',
        count: 26 
      },
      {
        slug: 'tvshows',
        count: 15 
      },
      {
        slug: 'films',
        count: 12 
      },
    ],
    titles: 'Elden Ring · Disco Elysium · Severance',
  },
  {
    handle: 'nadia_ink',
    name: 'Nadia',
    colour: 'var(--u-nadia-ink)',
    total: 52,
    top: [
      {
        slug: 'manga',
        count: 20 
      },
      {
        slug: 'games',
        count: 16 
      },
      {
        slug: 'anime',
        count: 8 
      },
    ],
    titles: 'Berserk · Vagabond · Bloodborne',
  },
  {
    handle: 'jonasn8',
    name: 'Jonas',
    colour: 'var(--u-jonasn8)',
    total: 52,
    top: [
      {
        slug: 'films',
        count: 26 
      },
      {
        slug: 'games',
        count: 10 
      },
      {
        slug: 'books',
        count: 6 
      },
    ],
    titles: 'The Wailing · Pulse · Silent Hill 2',
  },
  {
    handle: 'tomasreads',
    name: 'Tomas',
    colour: 'var(--u-tomasreads)',
    total: 285,
    top: [
      {
        slug: 'books',
        count: 214
      },
      {
        slug: 'films',
        count: 40
      },
      {
        slug: 'tvshows',
        count: 12
      },
    ],
    titles: 'Stalker · The Turin Horse · The Mirror',
  },
]
