<script setup>
import {
  computed,
  onUnmounted
} from 'vue'
import {
  NCard,
  NSpace,
  NText,
  NButton,
  NIcon
} from 'naive-ui'
import { useI18n } from 'vue-i18n'
import { useImportStore } from '@/stores/import.store'
import {
  IMPORT_CATEGORIES,
  IMPORT_CATEGORY_ICONS,
  IMPORT_SOURCES,
  preloadImportFlow
} from '@/features/settings/importSources'

const { t } = useI18n()
const importStore = useImportStore()

const sourceGroups = computed(() => IMPORT_CATEGORIES
  .map(category => ({
    category,
    label: t(`settings.external.categories.${category}`),
    sources: IMPORT_SOURCES.filter(source => source.category === category)
  }))
  .filter(group => group.sources.length > 0))

const activeSource = computed(() =>
  IMPORT_SOURCES.find(source => source.id === importStore.source) || null
)

onUnmounted(() => {
  importStore.reset()
})
</script>

<template>
  <div>
    <!-- begin::Sources -->
    <template v-if="!importStore.source">
      <n-space
        vertical
        :size="20"
      >
        <n-text depth="3">
          {{ t('settings.external.description') }}
        </n-text>

        <div class="source-groups">
          <section
            v-for="group in sourceGroups"
            :key="group.category"
            class="source-group"
          >
            <div class="source-group__header">
              <n-icon
                :component="IMPORT_CATEGORY_ICONS[group.category]"
                :size="16"
                class="source-group__icon"
              />
              <n-text
                depth="3"
                class="source-group__title"
              >
                {{ group.label }}
              </n-text>
            </div>

            <div class="sources-grid">
              <n-card
                v-for="source in group.sources"
                :key="source.id"
                class="source-card"
                size="small"
                tabindex="0"
                role="button"
                @mouseenter="preloadImportFlow(source.id)"
                @focus="preloadImportFlow(source.id)"
                @pointerdown="preloadImportFlow(source.id)"
                @click="importStore.openSource(source.id)"
                @keyup.enter="importStore.openSource(source.id)"
                @keyup.space.prevent="importStore.openSource(source.id)"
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
                    <img
                      :src="source.logo"
                      alt=""
                      class="source-card__logo"
                      width="32"
                      height="32"
                    >
                    <n-text class="font-weight-500 fz-18">
                      {{ t(`settings.external.sources.${source.id}.title`) }}
                    </n-text>
                  </n-space>
                  <n-text
                    depth="3"
                    class="source-card__description"
                  >
                    {{ t(`settings.external.sources.${source.id}.description`) }}
                  </n-text>
                </n-space>
              </n-card>
            </div>
          </section>
        </div>
      </n-space>
    </template>
    <!-- end::Sources -->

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
        <component
          :is="activeSource.flow"
          v-if="activeSource"
        />
      </n-space>
    </template>
    <!-- end::Import Flow -->
  </div>
</template>

<style scoped lang="scss">
.source-groups {
  display: flex;
  flex-direction: column;
  gap: 28px;
}

.source-group {
  container-type: inline-size;

  &__header {
    display: flex;
    align-items: center;
    gap: 8px;
    margin-bottom: 12px;
  }

  &__title {
    font-size: 14px;
    font-weight: 500;
  }

  &__icon {
    flex: none;
    opacity: 0.65;
  }
}

.sources-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px;
}

@media (max-width: 1400px) {
  .sources-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 720px) {
  .sources-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}

.source-card {
  cursor: pointer;
  transition: border-color 0.2s ease;

  &__logo {
    display: block;
    flex: none;
    width: 32px;
    height: 32px;
    border-radius: 6px;
    object-fit: contain;
  }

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
