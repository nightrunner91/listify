<script setup>
import {
  PhFileCode as JsonIcon,
  PhTable as CsvIcon
} from 'phosphor-vue'
import {
  NButton,
  NIcon,
  NGrid,
  NGridItem,
  NCheckboxGroup,
  NCheckbox,
  NText,
  NButtonGroup,
  NSpace
} from 'naive-ui'
import { useRecordsStore } from '@/stores/records.store'
import { useI18n } from 'vue-i18n'

const { t } = useI18n()
const recordsStore = useRecordsStore()
</script>

<template>
  <div class="export-panel">
    <!-- begin::Category Selection -->
    <div class="mb-3">
      <n-text
        depth="3"
        class="fz-12 font-weight-600 letter-spacing-1"
      >
        {{ t('export.sectionCategories') }}
      </n-text>
    </div>
    <n-checkbox-group
      v-model:value="recordsStore.selectedCategories"
      class="mb-6"
    >
      <n-grid
        item-responsive
        responsive="screen"
        :x-gap="12"
        :y-gap="8"
        :cols="2"
      >
        <n-grid-item span="2 s:1">
          <n-checkbox
            value="games"
            :label="t('categories.games')"
          />
        </n-grid-item>
        <n-grid-item span="2 s:1">
          <n-checkbox
            value="tvshows"
            :label="t('categories.tvshows')"
          />
        </n-grid-item>
        <n-grid-item span="2 s:1">
          <n-checkbox
            value="anime"
            :label="t('categories.anime')"
          />
        </n-grid-item>
        <n-grid-item span="2 s:1">
          <n-checkbox
            value="films"
            :label="t('categories.films')"
          />
        </n-grid-item>
        <n-grid-item span="2 s:1">
          <n-checkbox
            value="manga"
            :label="t('categories.manga')"
          />
        </n-grid-item>
        <n-grid-item span="2 s:1">
          <n-checkbox
            value="books"
            :label="t('categories.books')"
          />
        </n-grid-item>
        <n-grid-item span="2 s:1">
          <n-checkbox
            value="music"
            :label="t('categories.music')"
          />
        </n-grid-item>
      </n-grid>
    </n-checkbox-group>
    <!-- end::Category Selection -->

    <!-- begin::Custom List Selection -->
    <template v-if="recordsStore.customLists.length > 0">
      <div class="mb-3">
        <n-text
          depth="3"
          class="fz-12 font-weight-600 letter-spacing-1"
        >
          {{ t('export.sectionCustomLists') }}
        </n-text>
      </div>
      <n-checkbox-group
        v-model:value="recordsStore.selectedCustomLists"
        class="mb-6"
      >
        <n-grid
          item-responsive
          responsive="screen"
          :x-gap="12"
          :y-gap="8"
          :cols="1"
        >
          <n-grid-item
            v-for="list in recordsStore.customLists"
            :key="list.id"
            span="2 s:1"
          >
            <n-checkbox
              :value="list.id"
              :label="list.name"
            />
          </n-grid-item>
        </n-grid>
      </n-checkbox-group>
    </template>
    <!-- end::Custom List Selection -->

    <n-divider class="my-4" />

    <!-- begin::Format & Actions -->
    <div class="mb-3">
      <n-text
        depth="3"
        class="fz-12 font-weight-600 letter-spacing-1"
      >
        {{ t('export.sectionFormat') }}
      </n-text>
    </div>
    <n-button-group
      block
      class="w-100 mb-4"
    >
      <n-button
        primary
        class="w-50"
        @click="recordsStore.exportCollection('json')"
      >
        <template #icon>
          <n-icon :component="JsonIcon" />
        </template>
        JSON
      </n-button>
      <n-button
        primary
        class="w-50"
        @click="recordsStore.exportCollection('csv')"
      >
        <template #icon>
          <n-icon :component="CsvIcon" />
        </template>
        CSV
      </n-button>
    </n-button-group>
    <n-space
      align="start"
      :size="8"
      :wrap-item="false"
      class="fz-13"
    >
      <n-text depth="3">
        {{ t('export.footerInfo') }}
      </n-text>
    </n-space>
    <!-- end::Format & Actions -->
  </div>
</template>
