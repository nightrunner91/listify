<script setup>
import {computed} from 'vue'
import {
  NCard,
  NSpace,
  NText,
  NButton,
  NCollapse,
  NCollapseItem,
  NAlert,
  NEmpty,
  NScrollbar,
  NTag,
  useMessage
} from 'naive-ui'
import { useI18n } from 'vue-i18n'
import { useImportStore } from '@/stores/import.store'
import { useRecordsStore } from '@/stores/records.store'
import {
  importErrorMessage,
  importWarningMessage
} from '@/features/settings/importErrors'

const {
  t, te 
} = useI18n()
const importStore = useImportStore()
const recordsStore = useRecordsStore()
const message = useMessage()

const emit = defineEmits(['back'])

const preview = computed(() => importStore.preview)
const added = computed(() => preview.value?.toAdd || [])
const skipped = computed(() => preview.value?.duplicates || [])
const category = computed(() => {
  if (importStore.source === 'steam' || importStore.source === 'hltb' || importStore.source === 'mvgl') return 'games'
  if (importStore.source === 'mal' || importStore.source === 'shikimori') return 'anime'
  if (importStore.source === 'imdb') return 'films'
  if (importStore.source === 'goodreads' || importStore.source === 'storygraph') return 'books'
  if (importStore.source === 'spotify' || importStore.source === 'apple_music') return 'music'
  if (importStore.source === 'myshows') return 'tvshows'
  return 'films'
})

function itemCategory(item) {
  return item?.category || category.value
}

const warnings = computed(() => {
  const codes = preview.value?.warnings || []
  return codes
    .map(code => importWarningMessage(t, te, code))
    .filter(Boolean)
})

const commitErrorText = computed(() => {
  if (!importStore.error) return ''
  return importErrorMessage(t, te, importStore.error)
})

async function confirm() {
  if (importStore.committing || added.value.length === 0) return

  const count = await importStore.commit()
  if (count === null) return

  await recordsStore.restoreRecords()
  message.success(t('settings.external.success', { count }))
  importStore.reset()
}
</script>

<template>
  <n-card
    size="small"
    class="import-preview"
  >
    <n-space
      vertical
      :size="16"
    >
      <n-text class="font-weight-500 fz-18">
        {{ t('settings.external.preview.summary', { added: added.length, skipped: skipped.length }) }}
      </n-text>

      <n-alert
        v-for="(warning, index) in warnings"
        :key="index"
        type="warning"
      >
        {{ warning }}
      </n-alert>

      <n-collapse>
        <n-collapse-item
          :title="t('settings.external.preview.addedTitle', { count: added.length })"
          name="added"
          :disabled="added.length === 0"
        >
          <n-scrollbar style="max-height: 240px">
            <n-space
              vertical
              :size="6"
            >
              <n-space
                v-for="(item, index) in added"
                :key="`added-${index}`"
                justify="space-between"
                align="center"
                :wrap-item="false"
                class="preview-row"
              >
                <n-text class="preview-row__title">
                  {{ item.title }}
                </n-text>
                <n-tag
                  size="small"
                  :bordered="false"
                >
                  {{ recordsStore.getLabelName(itemCategory(item), item.label) }}
                </n-tag>
              </n-space>
            </n-space>
          </n-scrollbar>
        </n-collapse-item>

        <n-collapse-item
          :title="t('settings.external.preview.skippedTitle', { count: skipped.length })"
          name="skipped"
          :disabled="skipped.length === 0"
        >
          <n-scrollbar style="max-height: 240px">
            <n-space
              vertical
              :size="6"
            >
              <n-space
                v-for="(item, index) in skipped"
                :key="`skipped-${index}`"
                justify="space-between"
                align="center"
                :wrap-item="false"
                class="preview-row"
              >
                <n-text class="preview-row__title">
                  {{ item.title }}
                </n-text>
                <n-tag
                  size="small"
                  :bordered="false"
                >
                  {{ recordsStore.getLabelName(itemCategory(item), item.label) }}
                </n-tag>
              </n-space>
            </n-space>
          </n-scrollbar>
        </n-collapse-item>
      </n-collapse>

      <n-empty
        v-if="added.length === 0"
        :description="t('settings.external.preview.noAdded')"
      />

      <n-alert
        v-if="commitErrorText"
        type="error"
      >
        {{ commitErrorText }}
      </n-alert>

      <n-space
        justify="space-between"
        align="center"
        :wrap-item="false"
      >
        <n-button
          secondary
          :disabled="importStore.committing"
          @click="emit('back')"
        >
          {{ t('settings.external.preview.back') }}
        </n-button>
        <n-button
          type="primary"
          :loading="importStore.committing"
          :disabled="added.length === 0"
          @click="confirm"
        >
          {{ t('settings.external.preview.importButton', { count: added.length }) }}
        </n-button>
      </n-space>
    </n-space>
  </n-card>
</template>

<style scoped lang="scss">
.preview-row {
  width: 100%;
  gap: 8px;

  &__title {
    min-width: 0;
    overflow-wrap: anywhere;
  }
}
</style>
