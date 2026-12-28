<script setup>
import {computed} from 'vue'
import {
  NCard,
  NSpace,
  NText,
  NUpload,
  NUploadDragger,
  NIcon,
  NAlert,
  NButton,
  NEmpty,
  NSpin,
  NA,
  NP
} from 'naive-ui'
import UploadIcon from 'phosphor-vue/dist/esm/components/PhUploadSimple.vue.js'
import { useI18n } from 'vue-i18n'
import { useImportStore } from '@/stores/import.store'
import { importErrorMessage } from '@/features/settings/importErrors'
import ImportPreview from './ImportPreview.vue'

const { t } = useI18n()
const importStore = useImportStore()

const letterboxdDataUrl = 'https://letterboxd.com/settings/data/'

const errorText = computed(() => {
  if (!importStore.error) return ''
  return importErrorMessage(t, importStore.error)
})

function handleBeforeUpload(data) {
  const file = data?.file?.file
  if (file && !importStore.loading) {
    importStore.previewLetterboxd(file)
  }
  // Parsed by the store/preview request — do not submit to an upload endpoint.
  return false
}
</script>

<template>
  <n-space
    vertical
    :size="16"
  >
    <n-card
      :title="t('settings.external.letterboxd.title')"
      size="small"
    >
      <n-space
        vertical
        :size="12"
      >
        <n-text>
          {{ t('settings.external.letterboxd.instruction') }}
        </n-text>
        <n-a
          :href="letterboxdDataUrl"
          target="_blank"
          rel="noopener noreferrer"
        >
          {{ t('settings.external.letterboxd.dataLink') }}
        </n-a>
      </n-space>
    </n-card>

    <template v-if="importStore.preview && importStore.preview.total > 0">
      <import-preview @back="importStore.backToInput()" />
    </template>

    <template v-else-if="importStore.preview">
      <n-card size="small">
        <n-empty :description="t('settings.external.letterboxd.emptyDescription')">
          <template #extra>
            <n-button
              secondary
              @click="importStore.backToInput()"
            >
              {{ t('settings.external.preview.back') }}
            </n-button>
          </template>
        </n-empty>
      </n-card>
    </template>

    <n-card
      v-else
      size="small"
    >
      <n-space
        vertical
        :size="12"
      >
        <n-upload
          accept=".zip"
          :max="1"
          :show-file-list="false"
          :default-upload="false"
          :disabled="importStore.loading"
          @before-upload="handleBeforeUpload"
        >
          <n-upload-dragger>
            <div class="mb-3">
              <n-icon
                :component="UploadIcon"
                size="48"
                :depth="4"
              />
            </div>
            <n-text>
              {{ t('settings.external.letterboxd.dropzoneText') }}
            </n-text>
            <n-p
              depth="3"
              class="fz-13 mt-2 mb-0"
            >
              {{ t('settings.external.letterboxd.dropzoneHint') }}
            </n-p>
          </n-upload-dragger>
        </n-upload>

        <n-space
          v-if="importStore.loading"
          justify="center"
        >
          <n-spin size="small" />
        </n-space>

        <n-alert
          v-if="errorText"
          type="error"
        >
          {{ errorText }}
        </n-alert>
      </n-space>
    </n-card>
  </n-space>
</template>
