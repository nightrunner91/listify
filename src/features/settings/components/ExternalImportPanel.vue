<script setup>
import {onUnmounted} from 'vue'
import {
  NCard,
  NSpace,
  NText,
  NButton,
  NIcon
} from 'naive-ui'
import {
  PhGameController as SteamIcon,
  PhFilmSlate as LetterboxdIcon,
  PhTelevision as MalIcon,
  PhFilmStrip as ImdbIcon,
  PhSparkle as ShikimoriIcon,
  PhHourglass as HltbIcon,
  PhBooks as GoodreadsIcon,
  PhMonitorPlay as MyShowsIcon
} from 'phosphor-vue'
import { useI18n } from 'vue-i18n'
import { useImportStore } from '@/stores/import.store'
import SteamImportFlow from './SteamImportFlow.vue'
import LetterboxdImportFlow from './LetterboxdImportFlow.vue'
import MalImportFlow from './MalImportFlow.vue'
import ImdbImportFlow from './ImdbImportFlow.vue'
import ShikimoriImportFlow from './ShikimoriImportFlow.vue'
import HltbImportFlow from './HltbImportFlow.vue'
import GoodreadsImportFlow from './GoodreadsImportFlow.vue'
import MyshowsImportFlow from './MyshowsImportFlow.vue'

const { t } = useI18n()
const importStore = useImportStore()

onUnmounted(() => {
  importStore.reset()
})
</script>

<template>
  <div>
    <!-- begin::Sources Grid -->
    <template v-if="!importStore.source">
      <n-space
        vertical
        :size="20"
      >
        <n-text depth="3">
          {{ t('settings.external.description') }}
        </n-text>

        <div class="sources-grid">
          <n-card
            class="source-card"
            size="small"
            tabindex="0"
            role="button"
            @click="importStore.openSource('steam')"
            @keyup.enter="importStore.openSource('steam')"
          >
            <n-space
              vertical
              :size="12"
            >
              <n-space
                align="center"
                :size="12"
                :wrap-item="false"
              >
                <n-icon
                  :component="SteamIcon"
                  :size="32"
                />
                <n-text class="font-weight-500 fz-18">
                  {{ t('settings.external.sources.steam.title') }}
                </n-text>
              </n-space>
              <n-text
                depth="3"
                class="source-card__description"
              >
                {{ t('settings.external.sources.steam.description') }}
              </n-text>
              <n-button
                secondary
                size="small"
                @click.stop="importStore.openSource('steam')"
              >
                {{ t('settings.external.open') }}
              </n-button>
            </n-space>
          </n-card>

          <n-card
            class="source-card"
            size="small"
            tabindex="0"
            role="button"
            @click="importStore.openSource('letterboxd')"
            @keyup.enter="importStore.openSource('letterboxd')"
          >
            <n-space
              vertical
              :size="12"
            >
              <n-space
                align="center"
                :size="12"
                :wrap-item="false"
              >
                <n-icon
                  :component="LetterboxdIcon"
                  :size="32"
                />
                <n-text class="font-weight-500 fz-18">
                  {{ t('settings.external.sources.letterboxd.title') }}
                </n-text>
              </n-space>
              <n-text
                depth="3"
                class="source-card__description"
              >
                {{ t('settings.external.sources.letterboxd.description') }}
              </n-text>
              <n-button
                secondary
                size="small"
                @click.stop="importStore.openSource('letterboxd')"
              >
                {{ t('settings.external.open') }}
              </n-button>
            </n-space>
          </n-card>

          <n-card
            class="source-card"
            size="small"
            tabindex="0"
            role="button"
            @click="importStore.openSource('mal')"
            @keyup.enter="importStore.openSource('mal')"
          >
            <n-space
              vertical
              :size="12"
            >
              <n-space
                align="center"
                :size="12"
                :wrap-item="false"
              >
                <n-icon
                  :component="MalIcon"
                  :size="32"
                />
                <n-text class="font-weight-500 fz-18">
                  {{ t('settings.external.sources.mal.title') }}
                </n-text>
              </n-space>
              <n-text
                depth="3"
                class="source-card__description"
              >
                {{ t('settings.external.sources.mal.description') }}
              </n-text>
              <n-button
                secondary
                size="small"
                @click.stop="importStore.openSource('mal')"
              >
                {{ t('settings.external.open') }}
              </n-button>
            </n-space>
          </n-card>

          <n-card
            class="source-card"
            size="small"
            tabindex="0"
            role="button"
            @click="importStore.openSource('imdb')"
            @keyup.enter="importStore.openSource('imdb')"
          >
            <n-space
              vertical
              :size="12"
            >
              <n-space
                align="center"
                :size="12"
                :wrap-item="false"
              >
                <n-icon
                  :component="ImdbIcon"
                  :size="32"
                />
                <n-text class="font-weight-500 fz-18">
                  {{ t('settings.external.sources.imdb.title') }}
                </n-text>
              </n-space>
              <n-text
                depth="3"
                class="source-card__description"
              >
                {{ t('settings.external.sources.imdb.description') }}
              </n-text>
              <n-button
                secondary
                size="small"
                @click.stop="importStore.openSource('imdb')"
              >
                {{ t('settings.external.open') }}
              </n-button>
            </n-space>
          </n-card>

          <n-card
            class="source-card"
            size="small"
            tabindex="0"
            role="button"
            @click="importStore.openSource('shikimori')"
            @keyup.enter="importStore.openSource('shikimori')"
          >
            <n-space
              vertical
              :size="12"
            >
              <n-space
                align="center"
                :size="12"
                :wrap-item="false"
              >
                <n-icon
                  :component="ShikimoriIcon"
                  :size="32"
                />
                <n-text class="font-weight-500 fz-18">
                  {{ t('settings.external.sources.shikimori.title') }}
                </n-text>
              </n-space>
              <n-text
                depth="3"
                class="source-card__description"
              >
                {{ t('settings.external.sources.shikimori.description') }}
              </n-text>
              <n-button
                secondary
                size="small"
                @click.stop="importStore.openSource('shikimori')"
              >
                {{ t('settings.external.open') }}
              </n-button>
            </n-space>
          </n-card>

          <n-card
            class="source-card"
            size="small"
            tabindex="0"
            role="button"
            @click="importStore.openSource('hltb')"
            @keyup.enter="importStore.openSource('hltb')"
          >
            <n-space
              vertical
              :size="12"
            >
              <n-space
                align="center"
                :size="12"
                :wrap-item="false"
              >
                <n-icon
                  :component="HltbIcon"
                  :size="32"
                />
                <n-text class="font-weight-500 fz-18">
                  {{ t('settings.external.sources.hltb.title') }}
                </n-text>
              </n-space>
              <n-text
                depth="3"
                class="source-card__description"
              >
                {{ t('settings.external.sources.hltb.description') }}
              </n-text>
              <n-button
                secondary
                size="small"
                @click.stop="importStore.openSource('hltb')"
              >
                {{ t('settings.external.open') }}
              </n-button>
            </n-space>
          </n-card>

          <n-card
            class="source-card"
            size="small"
            tabindex="0"
            role="button"
            @click="importStore.openSource('goodreads')"
            @keyup.enter="importStore.openSource('goodreads')"
          >
            <n-space
              vertical
              :size="12"
            >
              <n-space
                align="center"
                :size="12"
                :wrap-item="false"
              >
                <n-icon
                  :component="GoodreadsIcon"
                  :size="32"
                />
                <n-text class="font-weight-500 fz-18">
                  {{ t('settings.external.sources.goodreads.title') }}
                </n-text>
              </n-space>
              <n-text
                depth="3"
                class="source-card__description"
              >
                {{ t('settings.external.sources.goodreads.description') }}
              </n-text>
              <n-button
                secondary
                size="small"
                @click.stop="importStore.openSource('goodreads')"
              >
                {{ t('settings.external.open') }}
              </n-button>
            </n-space>
          </n-card>

          <n-card
            class="source-card"
            size="small"
            tabindex="0"
            role="button"
            @click="importStore.openSource('myshows')"
            @keyup.enter="importStore.openSource('myshows')"
          >
            <n-space
              vertical
              :size="12"
            >
              <n-space
                align="center"
                :size="12"
                :wrap-item="false"
              >
                <n-icon
                  :component="MyShowsIcon"
                  :size="32"
                />
                <n-text class="font-weight-500 fz-18">
                  {{ t('settings.external.sources.myshows.title') }}
                </n-text>
              </n-space>
              <n-text
                depth="3"
                class="source-card__description"
              >
                {{ t('settings.external.sources.myshows.description') }}
              </n-text>
              <n-button
                secondary
                size="small"
                @click.stop="importStore.openSource('myshows')"
              >
                {{ t('settings.external.open') }}
              </n-button>
            </n-space>
          </n-card>
        </div>
      </n-space>
    </template>
    <!-- end::Sources Grid -->

    <!-- begin::Import Flow -->
    <template v-else>
      <n-space
        vertical
        :size="16"
      >
        <div>
          <n-button
            quaternary
            size="small"
            @click="importStore.backToSources()"
          >
            ← {{ t('settings.external.backToSources') }}
          </n-button>
        </div>
        <steam-import-flow v-if="importStore.source === 'steam'" />
        <letterboxd-import-flow v-else-if="importStore.source === 'letterboxd'" />
        <mal-import-flow v-else-if="importStore.source === 'mal'" />
        <imdb-import-flow v-else-if="importStore.source === 'imdb'" />
        <goodreads-import-flow v-else-if="importStore.source === 'goodreads'" />
        <hltb-import-flow v-else-if="importStore.source === 'hltb'" />
        <myshows-import-flow v-else-if="importStore.source === 'myshows'" />
        <shikimori-import-flow v-else />
      </n-space>
    </template>
    <!-- end::Import Flow -->
  </div>
</template>

<style scoped lang="scss">
.sources-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px;

  @media (max-width: 1024px) {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  @media (max-width: 640px) {
    grid-template-columns: 1fr;
  }
}

.source-card {
  cursor: pointer;
  transition: border-color 0.2s ease;

  &__description {
    display: block;
    min-height: calc(2 * 1.6em);
    line-height: 1.6;
  }

  &:hover {
    border-color: var(--n-color-target);
  }

  &:focus-visible {
    outline: 2px solid var(--n-primary-color);
    outline-offset: 2px;
  }
}
</style>
