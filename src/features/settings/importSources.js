import {
  PhFilmSlate,
  PhGameController,
  PhSparkle,
  PhBooks
} from 'phosphor-vue'
import steamLogo from '@/assets/services/steam.png'
import letterboxdLogo from '@/assets/services/letterboxd.png'
import malLogo from '@/assets/services/mal.png'
import imdbLogo from '@/assets/services/imdb.png'
import shikimoriLogo from '@/assets/services/shikimori.png'
import hltbLogo from '@/assets/services/hltb.png'
import mvglLogo from '@/assets/services/mvgl.png'
import goodreadsLogo from '@/assets/services/goodreads.png'
import storygraphLogo from '@/assets/services/storygraph.png'
import myshowsLogo from '@/assets/services/myshows.png'
import SteamImportFlow from '@/features/settings/components/SteamImportFlow.vue'
import LetterboxdImportFlow from '@/features/settings/components/LetterboxdImportFlow.vue'
import MalImportFlow from '@/features/settings/components/MalImportFlow.vue'
import ImdbImportFlow from '@/features/settings/components/ImdbImportFlow.vue'
import ShikimoriImportFlow from '@/features/settings/components/ShikimoriImportFlow.vue'
import HltbImportFlow from '@/features/settings/components/HltbImportFlow.vue'
import MvglImportFlow from '@/features/settings/components/MvglImportFlow.vue'
import GoodreadsImportFlow from '@/features/settings/components/GoodreadsImportFlow.vue'
import StorygraphImportFlow from '@/features/settings/components/StorygraphImportFlow.vue'
import MyshowsImportFlow from '@/features/settings/components/MyshowsImportFlow.vue'

// Display order of category sections on the import page.
export const IMPORT_CATEGORIES = ['films', 'games', 'anime', 'books']

export const IMPORT_CATEGORY_ICONS = {
  films: PhFilmSlate,
  games: PhGameController,
  anime: PhSparkle,
  books: PhBooks
}

// Add a new source here: the grid, sections and flow switch pick it up automatically.
export const IMPORT_SOURCES = [
  {
    id: 'imdb',
    category: 'films',
    logo: imdbLogo,
    flow: ImdbImportFlow
  },
  {
    id: 'letterboxd',
    category: 'films',
    logo: letterboxdLogo,
    flow: LetterboxdImportFlow
  },
  {
    id: 'myshows',
    category: 'films',
    logo: myshowsLogo,
    flow: MyshowsImportFlow
  },
  {
    id: 'steam',
    category: 'games',
    logo: steamLogo,
    flow: SteamImportFlow
  },
  {
    id: 'hltb',
    category: 'games',
    logo: hltbLogo,
    flow: HltbImportFlow
  },
  {
    id: 'mvgl',
    category: 'games',
    logo: mvglLogo,
    flow: MvglImportFlow
  },
  {
    id: 'mal',
    category: 'anime',
    logo: malLogo,
    flow: MalImportFlow
  },
  {
    id: 'shikimori',
    category: 'anime',
    logo: shikimoriLogo,
    flow: ShikimoriImportFlow
  },
  {
    id: 'goodreads',
    category: 'books',
    logo: goodreadsLogo,
    flow: GoodreadsImportFlow
  },
  {
    id: 'storygraph',
    category: 'books',
    logo: storygraphLogo,
    flow: StorygraphImportFlow
  }
]
