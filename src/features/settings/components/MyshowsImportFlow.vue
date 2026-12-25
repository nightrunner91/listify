<script setup>
import {
  ref,
  computed
} from 'vue'
import {
  NCard,
  NSpace,
  NText,
  NInput,
  NButton,
  NAlert,
  NEmpty,
  NA
} from 'naive-ui'
import { useI18n } from 'vue-i18n'
import { useImportStore } from '@/stores/import.store'
import { importErrorMessage } from '@/features/settings/importErrors'
import ImportPreview from './ImportPreview.vue'

const {
  t, te 
} = useI18n()
const importStore = useImportStore()

const profile = ref('')
const myshowsUrl = 'https://myshows.me/'

const errorText = computed(() => {
  if (!importStore.error) return ''
  return importErrorMessage(t, te, importStore.error)
})

const buttonLabel = computed(() => (
  importStore.error?.code === 'MYSHOWS_PROFILE_HIDDEN'
    ? t('settings.external.myshows.retry')
    : t('settings.external.myshows.loadButton')
))

async function submit() {
  const value = profile.value.trim()
  if (!value || importStore.loading) return
  await importStore.previewMyShows(value)
}
</script>

<template>
  <n-space
    vertical
    :size="16"
  >
    <n-card
      :title="t('settings.external.myshows.title')"
      size="small"
    >
      <n-space
        vertical
        :size="12"
      >
        <n-text>
          {{ t('settings.external.myshows.instruction') }}
        </n-text>
        <n-a
          :href="myshowsUrl"
          target="_blank"
          rel="noopener noreferrer"
        >
          {{ t('settings.external.myshows.siteLink') }}
        </n-a>
      </n-space>
    </n-card>

    <template v-if="importStore.preview && importStore.preview.total > 0">
      <import-preview @back="importStore.backToInput()" />
    </template>

    <template v-else-if="importStore.preview">
      <n-card size="small">
        <n-empty :description="t('settings.external.myshows.emptyDescription')">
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
        <n-text
          depth="3"
          class="fz-12 font-weight-600 letter-spacing-1"
        >
          {{ t('settings.external.myshows.profileLabel') }}
        </n-text>
        <n-input
          v-model:value="profile"
          :placeholder="t('settings.external.myshows.profilePlaceholder')"
          :disabled="importStore.loading"
          clearable
          @keyup.enter="submit"
        />
        <n-alert
          v-if="errorText"
          type="error"
        >
          {{ errorText }}
        </n-alert>
        <n-space
          align="center"
          :size="8"
        >
          <n-button
            type="primary"
            :loading="importStore.loading"
            :disabled="!profile.trim()"
            @click="submit"
          >
            {{ buttonLabel }}
          </n-button>
        </n-space>
      </n-space>
    </n-card>
  </n-space>
</template>
