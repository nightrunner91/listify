<script setup>
import {
  computed,
  ref
} from 'vue'
import DownloadIcon from 'phosphor-vue/dist/esm/components/PhDownloadSimple.vue.js'
import JsonIcon from 'phosphor-vue/dist/esm/components/PhFileCode.vue.js'
import ListIcon from 'phosphor-vue/dist/esm/components/PhListBullets.vue.js'
import CsvIcon from 'phosphor-vue/dist/esm/components/PhTable.vue.js'
import {
  NButton,
  NCheckbox,
  NCheckboxGroup,
  NIcon,
  NList,
  NListItem,
  NRadio,
  NRadioGroup,
  NSpace,
  NText
} from 'naive-ui'
import {
  CATEGORIES,
  CATEGORY_ICONS,
  useRecordsStore
} from '@/stores/records.store'
import { useI18n } from 'vue-i18n'

const { t } = useI18n()
const recordsStore = useRecordsStore()

const format = ref('json')

const categories = computed(() => CATEGORIES.map(key => ({
  key,
  label: t(`categories.${key}`),
  icon: CATEGORY_ICONS[key],
  count: recordsStore.records?.[key]?.length || 0,
})))

const allCategoriesSelected = computed(() => (
  CATEGORIES.every(category => recordsStore.selectedCategories.includes(category))
))

const customLists = computed(() => recordsStore.customLists.map(list => ({
  id: list.id,
  name: list.name,
  count: list.records?.length || 0,
})))

const allListsSelected = computed(() => (
  customLists.value.length > 0 &&
  customLists.value.every(list => recordsStore.selectedCustomLists.includes(list.id))
))

const hasSelection = computed(() => (
  recordsStore.selectedCategories.length > 0 ||
  recordsStore.selectedCustomLists.length > 0
))

const formatOptions = computed(() => [
  {
    value: 'json',
    title: 'JSON',
    icon: JsonIcon,
    description: t('export.formats.json'),
  },
  {
    value: 'csv',
    title: 'CSV',
    icon: CsvIcon,
    description: t('export.formats.csv'),
  },
])

const selectedFormatLabel = computed(() => (
  formatOptions.value.find(option => option.value === format.value)?.title ?? ''
))

function toggleAllCategories() {
  recordsStore.selectedCategories = allCategoriesSelected.value
    ? []
    : [...CATEGORIES]
}

function toggleAllCustomLists() {
  recordsStore.selectedCustomLists = allListsSelected.value
    ? []
    : customLists.value.map(list => list.id)
}

function exportCollection() {
  if (!hasSelection.value) return
  recordsStore.exportCollection(format.value)
}
</script>

<template>
  <div class="export-panel">
    <n-space
      vertical
      :size="24"
    >
      <n-text
        depth="3"
        class="export-panel__intro"
      >
        {{ t('export.footerInfo') }}
      </n-text>

      <!-- begin::Categories -->
      <section class="export-section">
        <header class="export-section__header">
          <n-text
            depth="3"
            class="fz-12 font-weight-600 letter-spacing-1"
          >
            {{ t('export.sectionCategories') }}
          </n-text>
          <n-button
            text
            type="primary"
            size="small"
            @click="toggleAllCategories"
          >
            {{ allCategoriesSelected ? t('common.deselectAll') : t('common.selectAll') }}
          </n-button>
        </header>

        <n-checkbox-group v-model:value="recordsStore.selectedCategories">
          <n-list
            bordered
            hoverable
            class="export-list"
          >
            <n-list-item
              v-for="item in categories"
              :key="item.key"
            >
              <n-checkbox
                :value="item.key"
                class="export-row"
              >
                <span class="export-row__main">
                  <n-icon
                    :component="item.icon"
                    :size="18"
                    class="export-row__icon"
                  />
                  <span class="export-row__name">{{ item.label }}</span>
                </span>
                <n-text
                  depth="3"
                  class="fz-12 export-row__meta"
                >
                  {{ item.count }} {{ t('customLists.items') }}
                </n-text>
              </n-checkbox>
            </n-list-item>
          </n-list>
        </n-checkbox-group>
      </section>
      <!-- end::Categories -->

      <!-- begin::Custom Lists -->
      <section
        v-if="customLists.length > 0"
        class="export-section"
      >
        <header class="export-section__header">
          <n-text
            depth="3"
            class="fz-12 font-weight-600 letter-spacing-1"
          >
            {{ t('export.sectionCustomLists') }}
          </n-text>
          <n-button
            text
            type="primary"
            size="small"
            @click="toggleAllCustomLists"
          >
            {{ allListsSelected ? t('common.deselectAll') : t('common.selectAll') }}
          </n-button>
        </header>

        <n-checkbox-group v-model:value="recordsStore.selectedCustomLists">
          <n-list
            bordered
            hoverable
            class="export-list"
          >
            <n-list-item
              v-for="list in customLists"
              :key="list.id"
            >
              <n-checkbox
                :value="list.id"
                class="export-row"
              >
                <span class="export-row__main">
                  <n-icon
                    :component="ListIcon"
                    :size="18"
                    class="export-row__icon"
                  />
                  <span class="export-row__name">{{ list.name }}</span>
                </span>
                <n-text
                  depth="3"
                  class="fz-12 export-row__meta"
                >
                  {{ list.count }} {{ t('customLists.items') }}
                </n-text>
              </n-checkbox>
            </n-list-item>
          </n-list>
        </n-checkbox-group>
      </section>
      <!-- end::Custom Lists -->

      <!-- begin::Format -->
      <section class="export-section">
        <header class="export-section__header">
          <n-text
            depth="3"
            class="fz-12 font-weight-600 letter-spacing-1"
          >
            {{ t('export.sectionFormat') }}
          </n-text>
        </header>

        <n-radio-group
          v-model:value="format"
          class="export-format-group"
        >
          <n-list
            bordered
            hoverable
            class="export-list"
          >
            <n-list-item
              v-for="option in formatOptions"
              :key="option.value"
            >
              <n-radio
                :value="option.value"
                class="export-row export-format-row"
              >
                <span class="export-format">
                  <span class="export-row__main">
                    <n-icon
                      :component="option.icon"
                      :size="18"
                      class="export-row__icon"
                    />
                    <span class="export-row__name">{{ option.title }}</span>
                  </span>
                  <n-text
                    depth="3"
                    class="fz-12 export-format__description"
                  >
                    {{ option.description }}
                  </n-text>
                </span>
              </n-radio>
            </n-list-item>
          </n-list>
        </n-radio-group>
      </section>
      <!-- end::Format -->

      <div class="export-actions">
        <n-button
          type="primary"
          :disabled="!hasSelection"
          @click="exportCollection"
        >
          <template #icon>
            <n-icon :component="DownloadIcon" />
          </template>
          {{ t('export.download', { format: selectedFormatLabel }) }}
        </n-button>
        <n-text
          v-if="!hasSelection"
          depth="3"
          class="fz-12"
        >
          {{ t('export.nothingSelected') }}
        </n-text>
      </div>
    </n-space>
  </div>
</template>

<style scoped lang="scss">
.export-panel__intro {
  line-height: 1.6;
}

.export-section {
  display: flex;
  flex-direction: column;
  gap: 12px;

  &__header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    min-height: 22px;
  }
}

.export-list {
  :deep(.n-list-item) {
    padding: 10px 16px;
  }
}

.export-row {
  width: 100%;
  min-width: 0;
  align-items: center;
  line-height: 1.4;

  :deep(.n-checkbox__label),
  :deep(.n-radio__label) {
    display: flex;
    flex: 1;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    min-width: 0;
  }

  &__main {
    display: inline-flex;
    align-items: center;
    gap: 10px;
    min-width: 0;
  }

  &__icon {
    flex: none;
    opacity: 0.65;
  }

  &__name {
    overflow: hidden;
    font-weight: 500;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  &__meta {
    flex: none;
    white-space: nowrap;
  }
}

.export-format-group {
  width: 100%;
}

.export-format-row {
  :deep(.n-radio__label) {
    align-items: flex-start;
  }
}

.export-format {
  display: flex;
  flex-direction: column;
  gap: 4px;
  width: 100%;

  .export-row__main {
    gap: 6px;
  }

  &__description {
    line-height: 1.5;
  }
}

.export-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
}
</style>
