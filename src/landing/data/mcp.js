/* The MCP flow's nodes: the services whose lists end up in Listify, the clients that read and
   update them through the public MCP server, and the example rows inside the hub card.

   Sources reuse the import desk's own names, marks and category colours, so the two sections
   always agree on what a service is. Clients are real marks from public/assets/icons, listed in
   icons-credits.json. Each client mark sits on a light tile so dark marks read in both themes. */

import { importGroups } from './imports.js'

const sourceById = new Map(
  importGroups.flatMap(group => group.sources.map(source => [source.id, source])),
)

const SOURCE_IDS = [
  'steam',
  'letterboxd',
  'imdb',
  'mal',
  'shikimori',
  'spotify',
  'goodreads',
  'myshows',
]

export const mcpSources = SOURCE_IDS
  .map(id => sourceById.get(id))
  .filter(Boolean)
  .map(({
    id, name, logo, colour 
  }) => ({
    id,
    name,
    logo,
    colour 
  }))

export const mcpClients = [
  {
    id: 'claude',
    name: 'Claude',
    logo: '/assets/icons/claude.svg' 
  },
  {
    id: 'codex',
    name: 'Codex',
    logo: '/assets/icons/openai-icon.svg'
  },
  {
    id: 'chatgpt',
    name: 'ChatGPT',
    logo: '/assets/icons/openai-icon.svg'
  },
  {
    id: 'gemini',
    name: 'Gemini CLI',
    logo: '/assets/icons/google-gemini-icon.svg'
  },
  {
    id: 'opencode',
    name: 'OpenCode',
    logo: '/assets/icons/opencode-icon.svg'
  },
  {
    id: 'cursor',
    name: 'Cursor',
    logo: '/assets/icons/cursor.svg'
  },
  {
    id: 'vscode',
    name: 'VS Code',
    logo: '/assets/icons/visual-studio-code.svg' 
  },
]

export const mcpHubRows = [
  {
    title: 'Hollow Knight',
    key: 'categories.games',
    colour: 'var(--c-games)' 
  },
  {
    title: 'Severance',
    key: 'categories.tvshows',
    colour: 'var(--c-tvshows)' 
  },
  {
    title: 'Dune: Part Two',
    key: 'categories.films',
    colour: 'var(--c-films)' 
  },
  {
    title: 'Frieren',
    key: 'categories.anime',
    colour: 'var(--c-anime)' 
  },
  {
    title: 'Piranesi',
    key: 'categories.books',
    colour: 'var(--c-books)' 
  },
]
