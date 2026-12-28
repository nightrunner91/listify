<script setup>
import UploadIcon from 'phosphor-vue/dist/esm/components/PhArchiveBox.vue.js'
import {
  NUpload,
  NUploadDragger,
  NIcon,
  NP,
  NSpace,
  NText
} from 'naive-ui'
import { useRecordsStore } from '@/stores/records.store'
import { useI18n } from 'vue-i18n'

const { t } = useI18n()
const recordsStore = useRecordsStore()
const emit = defineEmits(['uploaded'])

function handleBeforeUpload(data) {
  recordsStore.importCollection(data)
  emit('uploaded')
  // Never send the file to an upload endpoint — the store parses it locally.
  return false
}
</script>

<template>
  <n-upload
    id="import-collection"
    directory-dnd
    accept=".json,.csv"
    :max="1"
    :show-file-list="false"
    :default-upload="false"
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
      <n-p>
        {{ t('import.draggerText') }}
      </n-p>
      <n-space
        align="start"
        :size="8"
        :wrap-item="false"
        class="fz-14"
      >
        <n-text depth="3">
          {{ t('import.draggerInfo') }}
        </n-text>
      </n-space>
    </n-upload-dragger>
  </n-upload>
</template>
