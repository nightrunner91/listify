/* The ten public profiles the landing shows in its two drifting rows.

   A snapshot of api/scripts/seed/personas.js, not a live fetch: the page is prerendered, so the
   numbers ship in the HTML and the rows never wait on the API. When a persona's records change in
   the seed, update the counts, the top three and the signature line here.

   `colour` is a token reference (the profile's own colour lives in 01-tokens.css); `top` carries
   category slugs and counts, and PersonCard resolves the slug to the app's label, icon and hue.
   The signatures are three titles from each shelf, picked to read as that person's taste. */

export const rowRight = [
  {
    handle: 'savepoint_ivy',
    name: 'Ivy',
    colour: 'var(--u-savepoint-ivy)',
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
    handle: 'vhs_marat',
    name: 'Marat',
    colour: 'var(--u-vhs-marat)',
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
    handle: 'fern_and_folio',
    name: 'Fern',
    colour: 'var(--u-fern-and-folio)',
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
    handle: 'frame_by_frame',
    name: 'K',
    colour: 'var(--u-frame-by-frame)',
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
    handle: 'rack_unit',
    name: 'Dima',
    colour: 'var(--u-rack-unit)',
    total: 37,
    top: [
      {
        slug: 'music',
        count: 27 
      },
      {
        slug: 'books',
        count: 3 
      },
      {
        slug: 'films',
        count: 3 
      },
    ],
    titles: 'A Love Supreme · Bitches Brew · Songs in the Key of Life',
  },
]

export const rowLeft = [
  {
    handle: 'sooah_rain',
    name: 'Soo-ah',
    colour: 'var(--u-sooah-rain)',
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
    handle: 'shelf_of_shame',
    name: 'Alex',
    colour: 'var(--u-shelf-of-shame)',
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
    handle: 'ink_and_iron',
    name: 'Nadia',
    colour: 'var(--u-ink-and-iron)',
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
    handle: 'nocturne_radio',
    name: 'Jonas',
    colour: 'var(--u-nocturne-radio)',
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
    handle: 'atlas_of_quiet',
    name: 'Tomas',
    colour: 'var(--u-atlas-of-quiet)',
    total: 52,
    top: [
      {
        slug: 'books',
        count: 24 
      },
      {
        slug: 'films',
        count: 18 
      },
      {
        slug: 'tvshows',
        count: 4 
      },
    ],
    titles: 'Stalker · The Turin Horse · The Mirror',
  },
]
