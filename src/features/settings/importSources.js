import { defineAsyncComponent } from 'vue'
import PhFilmSlate from 'phosphor-vue/dist/esm/components/PhFilmSlate.vue.js'
import PhGameController from 'phosphor-vue/dist/esm/components/PhGameController.vue.js'
import PhSparkle from 'phosphor-vue/dist/esm/components/PhSparkle.vue.js'
import PhBooks from 'phosphor-vue/dist/esm/components/PhBooks.vue.js'
import PhMusicNotes from 'phosphor-vue/dist/esm/components/PhMusicNotes.vue.js'
import steamLogo from '@/assets/services/steam.png'
import letterboxdLogo from '@/assets/services/letterboxd.png'
import spotifyLogo from '@/assets/services/spotify.png'
import appleMusicLogo from '@/assets/services/apple-music.png'
import malLogo from '@/assets/services/mal.png'
import imdbLogo from '@/assets/services/imdb.png'
import shikimoriLogo from '@/assets/services/shikimori.png'
import hltbLogo from '@/assets/services/hltb.png'
import mvglLogo from '@/assets/services/mvgl.png'
import goodreadsLogo from '@/assets/services/goodreads.png'
import storygraphLogo from '@/assets/services/storygraph.png'
import myshowsLogo from '@/assets/services/myshows.png'

// Flow screens only open after a source card is chosen, so each one is its own chunk.
const FLOW_LOADERS = {
  imdb: () => import('@/features/settings/components/ImdbImportFlow.vue'),
  letterboxd: () => import('@/features/settings/components/LetterboxdImportFlow.vue'),
  spotify: () => import('@/features/settings/components/SpotifyImportFlow.vue'),
  apple_music: () => import('@/features/settings/components/AppleMusicImportFlow.vue'),
  myshows: () => import('@/features/settings/components/MyshowsImportFlow.vue'),
  steam: () => import('@/features/settings/components/SteamImportFlow.vue'),
  hltb: () => import('@/features/settings/components/HltbImportFlow.vue'),
  mvgl: () => import('@/features/settings/components/MvglImportFlow.vue'),
  mal: () => import('@/features/settings/components/MalImportFlow.vue'),
  shikimori: () => import('@/features/settings/components/ShikimoriImportFlow.vue'),
  goodreads: () => import('@/features/settings/components/GoodreadsImportFlow.vue'),
  storygraph: () => import('@/features/settings/components/StorygraphImportFlow.vue'),
}

export function preloadImportFlow(id) {
  FLOW_LOADERS[id]?.().catch(() => {})
}

// Display order of category sections on the import page.
export const IMPORT_CATEGORIES = ['games', 'films', 'anime', 'books', 'music']

export const IMPORT_CATEGORY_ICONS = {
  films: PhFilmSlate,
  games: PhGameController,
  anime: PhSparkle,
  books: PhBooks,
  music: PhMusicNotes
}

// Add a new source here: the grid, sections and flow switch pick it up automatically.
export const IMPORT_SOURCES = [
  {
    id: 'imdb',
    category: 'films',
    logo: imdbLogo,
    flow: defineAsyncComponent(FLOW_LOADERS.imdb)
  },
  {
    id: 'letterboxd',
    category: 'films',
    logo: letterboxdLogo,
    flow: defineAsyncComponent(FLOW_LOADERS.letterboxd)
  },
  {
    id: 'spotify',
    category: 'music',
    logo: spotifyLogo,
    flow: defineAsyncComponent(FLOW_LOADERS.spotify)
  },
  {
    id: 'apple_music',
    category: 'music',
    logo: appleMusicLogo,
    flow: defineAsyncComponent(FLOW_LOADERS.apple_music)
  },
  {
    id: 'myshows',
    category: 'films',
    logo: myshowsLogo,
    flow: defineAsyncComponent(FLOW_LOADERS.myshows)
  },
  {
    id: 'steam',
    category: 'games',
    logo: steamLogo,
    flow: defineAsyncComponent(FLOW_LOADERS.steam)
  },
  {
    id: 'hltb',
    category: 'games',
    logo: hltbLogo,
    flow: defineAsyncComponent(FLOW_LOADERS.hltb)
  },
  {
    id: 'mvgl',
    category: 'games',
    logo: mvglLogo,
    flow: defineAsyncComponent(FLOW_LOADERS.mvgl)
  },
  {
    id: 'mal',
    category: 'anime',
    logo: malLogo,
    flow: defineAsyncComponent(FLOW_LOADERS.mal)
  },
  {
    id: 'shikimori',
    category: 'anime',
    logo: shikimoriLogo,
    flow: defineAsyncComponent(FLOW_LOADERS.shikimori)
  },
  {
    id: 'goodreads',
    category: 'books',
    logo: goodreadsLogo,
    flow: defineAsyncComponent(FLOW_LOADERS.goodreads)
  },
  {
    id: 'storygraph',
    category: 'books',
    logo: storygraphLogo,
    flow: defineAsyncComponent(FLOW_LOADERS.storygraph)
  }
]
