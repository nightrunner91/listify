/* The seven categories, in the app's order, with the hero's own order beside it.

   One list feeds the hero dots and pills, the sider, both category grids, the export dialog and the
   sidebar counts. Colours are token references rather than values, so the palette stays in
   src/landing/styles/01-tokens.css and the markup carries no hex. `key` is the lookup phase 4 (i18n)
   will use; `label` is the English fallback; `heroLabel` is the shorter form the pills read. */
export const categories = [
  {
    slug: 'games',
    key: 'categories.games',
    label: 'Games',
    colour: 'var(--c-games)',
    icon: 'i-games',
    count: 214 
  },
  {
    slug: 'tvshows',
    key: 'categories.tvshows',
    label: 'TV Shows',
    heroLabel: 'TV shows',
    colour: 'var(--c-tvshows)',
    icon: 'i-tv',
    count: 116 
  },
  {
    slug: 'anime',
    key: 'categories.anime',
    label: 'Anime',
    colour: 'var(--c-anime)',
    icon: 'i-anime',
    count: 105 
  },
  {
    slug: 'films',
    key: 'categories.films',
    label: 'Films',
    colour: 'var(--c-films)',
    icon: 'i-films',
    count: 666 
  },
  {
    slug: 'manga',
    key: 'categories.manga',
    label: 'Manga',
    colour: 'var(--c-manga)',
    icon: 'i-manga',
    count: 15 
  },
  {
    slug: 'books',
    key: 'categories.books',
    label: 'Books',
    colour: 'var(--c-books)',
    icon: 'i-books',
    count: 53 
  },
  {
    slug: 'music',
    key: 'categories.music',
    label: 'Music',
    colour: 'var(--c-music)',
    icon: 'i-music',
    count: 0 
  },
]

/* The opening screen lists the categories in a different order: the four the section leads with
   come first, then the rest. */
const heroOrder = ['games', 'films', 'tvshows', 'anime', 'manga', 'books', 'music']

export const heroCategories = heroOrder.map(slug => categories.find(category => category.slug === slug))

export const countOf = slug => categories.find(category => category.slug === slug).count
