<script setup>
import {
  ref,
  computed,
  onMounted
} from 'vue'
import {
  NGrid,
  NGridItem,
  NIcon,
  NCard,
  NSkeleton,
  NStatistic,
  NSpace,
  NNumberAnimation,
  NText
} from 'naive-ui'
import GamesIcon from 'phosphor-vue/dist/esm/components/PhGameController.vue.js'
import TvShowsIcon from 'phosphor-vue/dist/esm/components/PhTelevision.vue.js'
import FilmsIcon from 'phosphor-vue/dist/esm/components/PhFilmStrip.vue.js'
import AnimeIcon from 'phosphor-vue/dist/esm/components/PhSmileyWink.vue.js'
import MangaIcon from 'phosphor-vue/dist/esm/components/PhImageSquare.vue.js'
import BooksIcon from 'phosphor-vue/dist/esm/components/PhBooks.vue.js'
import MusicIcon from 'phosphor-vue/dist/esm/components/PhMusicNotes.vue.js'
import { useRouter } from 'vue-router'
import { useRecordsStore } from '@/stores/records.store'
import { useGridStore } from '@/stores/grid.store'
import { useThemeStore } from '@/stores/theme.store'
import { useI18n } from 'vue-i18n'

const { t } = useI18n()

const router = useRouter()
const recordsStore = useRecordsStore()
const gridStore = useGridStore()
const themeStore = useThemeStore()

const isLoading = ref(true)

onMounted(() => {
  isLoading.value = false
})

/** @type {import('vue').ComputedRef<Array>} */
const categories = computed(() => [
  {
    key: 'games',
    label: t('categories.games'),
    route: 'Games',
    icon: GamesIcon 
  },
  {
    key: 'tvshows',
    label: t('categories.tvshows'),
    route: 'TVShows',
    icon: TvShowsIcon 
  },
  {
    key: 'films',
    label: t('categories.films'),
    route: 'Films',
    icon: FilmsIcon 
  },
  {
    key: 'anime',
    label: t('categories.anime'),
    route: 'Anime',
    icon: AnimeIcon 
  },
  {
    key: 'manga',
    label: t('categories.manga'),
    route: 'Manga',
    icon: MangaIcon 
  },
  {
    key: 'books',
    label: t('categories.books'),
    route: 'Books',
    icon: BooksIcon 
  },
  {
    key: 'music',
    label: t('categories.music'),
    route: 'Music',
    icon: MusicIcon 
  },
])

/** @type {import('vue').ComputedRef<number>} */
const gridCols = computed(() => {
  const bp = gridStore.currentBreakpoint
  if (bp === 'xs') return 1
  if (bp === 's') return 2
  if (bp === 'm') return 3
  return 4
})

/**
 * @function getCount
 * @description Retrieves the number of records in a specific category
 * @param {string} key - Category key
 * @returns {import('vue').ComputedRef<number>}
 */
function getCount(key) {
  return recordsStore.recordsLength(key)
}

/**
 * @function getIconColor
 * @description Retrieves the themed color for a category's icon
 * @param {string} key - Category key
 * @returns {string}
 */
function getIconColor(key) {
  return themeStore.categoryColor(key) || 'var(--n-text-color)'
}
</script>

<template>
  <n-space
    vertical
    :size="16"
  >
    <n-text
      depth="3"
      class="fz-12 font-weight-600 letter-spacing-1"
    >
      {{ $t('home.categories') }}
    </n-text>
    <n-grid
      :cols="gridCols"
      :x-gap="24"
      :y-gap="24"
    >
      <!-- begin::Loading State -->
      <template v-if="isLoading">
        <n-grid-item
          v-for="n in 6"
          :key="n"
        >
          <n-card
            size="small"
            class="h-90 rounded-base"
          >
            <n-skeleton
              text
              :repeat="2"
            />
          </n-card>
        </n-grid-item>
      </template>
      <!-- end::Loading State -->

      <!-- begin::Category Cards -->
      <template v-else>
        <n-grid-item
          v-for="cat in categories"
          :key="cat.key"
        >
          <n-card
            size="medium"
            class="category-card cursor-pointer transition-all-short no-select"
            @click="router.push({ name: cat.route })"
          >
            <n-space
              align="start"
              :wrap="false"
              :wrap-items="false"
              justify="space-between"
            >
              <n-statistic :label="cat.label">
                <span
                  v-if="themeStore.reduceMotion"
                  class="font-weight-500"
                >
                  {{ getCount(cat.key).value }}
                </span>
                <n-number-animation
                  v-else
                  :to="getCount(cat.key).value"
                  class="font-weight-500"
                />
              </n-statistic>
              <n-icon
                :size="24"
                :color="getIconColor(cat.key)"
                class="opacity-8"
              >
                <component
                  :is="cat.icon"
                  weight="duotone"
                />
              </n-icon>
            </n-space>
          </n-card>
        </n-grid-item>
      </template>
      <!-- end::Category Cards -->
    </n-grid>
  </n-space>
</template>

<style scoped>
.category-card:hover {
  border-color: var(--n-color-target);
}
</style>
