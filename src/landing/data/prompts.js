/* The example prompts under the MCP flow: the things a connected agent understands in plain
   language. Each one borrows its category's own colour, icon and translated label from
   data/categories.js, so the cards agree with the app's categories and with the hub rows above.
   `mode` is what the prompt does to the collection: read it or write to it. The wording is
   translated under landing.mcp.ask.items.<id>. */

import { categories } from './categories.js'

const bySlug = new Map(categories.map(category => [category.slug, category]))

const EXAMPLES = [
  {
    id: 'topSeries',
    category: 'tvshows',
    mode: 'read'
  },
  {
    id: 'recommendAnime',
    category: 'anime',
    mode: 'read'
  },
  {
    id: 'gameStatus',
    category: 'games',
    mode: 'write'
  },
  {
    id: 'addBook',
    category: 'books',
    mode: 'write'
  },
  {
    id: 'musicPlaylist',
    category: 'music',
    mode: 'read'
  },
  {
    id: 'addFilm',
    category: 'films',
    mode: 'write'
  },
  {
    id: 'watchlistFilm',
    category: 'films',
    mode: 'read'
  },
  {
    id: 'plannedGames',
    category: 'games',
    mode: 'read'
  },
]

export const promptExamples = EXAMPLES.map(example => {
  const category = bySlug.get(example.category)
  return {
    ...example,
    colour: category.colour,
    icon: category.icon,
    categoryKey: category.key,
  }
})
