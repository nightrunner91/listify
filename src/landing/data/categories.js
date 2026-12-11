/* The seven categories, in the app's order, with the hero's own order beside it.

   One list feeds the hero dots and pills, the sider, both category grids, the export dialog and the
   sidebar counts. Colours are token references rather than values, so the palette stays in
   src/landing/styles/01-tokens.css and the markup carries no hex. `key` is the app's own category
   key, translated by src/i18n/locales/*.json; `label` stays as the English fallback a script or a
   new component can read without an i18n instance.

   `example` and `note` are the one record the landing's category index shows beside each shelf: a
   real title and, where the app tracks it, the season and episode. The demo collection stays the
   source for the drawn screens; these are the landing's examples, not the user's rows. */
export const categories = [
  {
    slug: 'games',
    key: 'categories.games',
    label: 'Games',
    colour: 'var(--c-games)',
    icon: 'i-games',
    count: 214,
    example: 'Hollow Knight'
  },
  {
    slug: 'tvshows',
    key: 'categories.tvshows',
    label: 'TV Shows',
    colour: 'var(--c-tvshows)',
    icon: 'i-tv',
    count: 116,
    example: 'Severance',
    note: 'S2 E7'
  },
  {
    slug: 'anime',
    key: 'categories.anime',
    label: 'Anime',
    colour: 'var(--c-anime)',
    icon: 'i-anime',
    count: 105,
    example: 'Frieren',
    note: 'S1 E12'
  },
  {
    slug: 'films',
    key: 'categories.films',
    label: 'Films',
    colour: 'var(--c-films)',
    icon: 'i-films',
    count: 666,
    example: 'Dune: Part Two'
  },
  {
    slug: 'manga',
    key: 'categories.manga',
    label: 'Manga',
    colour: 'var(--c-manga)',
    icon: 'i-manga',
    count: 15,
    example: 'Berserk'
  },
  {
    slug: 'books',
    key: 'categories.books',
    label: 'Books',
    colour: 'var(--c-books)',
    icon: 'i-books',
    count: 53,
    example: 'Piranesi'
  },
  {
    slug: 'music',
    key: 'categories.music',
    label: 'Music',
    colour: 'var(--c-music)',
    icon: 'i-music',
    count: 0,
    example: 'Blonde',
    note: 'Frank Ocean'
  },
]

/* The opening screen lists the categories in a different order: the four the section leads with
   come first, then the rest. */
const heroOrder = ['games', 'films', 'tvshows', 'anime', 'manga', 'books', 'music']

export const heroCategories = heroOrder.map(slug => categories.find(category => category.slug === slug))

export const countOf = slug => categories.find(category => category.slug === slug).count
