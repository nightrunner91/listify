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
const steamPrivacyUrl = 'https://steamcommunity.com/my/edit/settings'

const errorText = computed(() => {
  if (!importStore.error) return ''
  return importErrorMessage(t, te, importStore.error)
})

const buttonLabel = computed(() => (
  importStore.error?.code === 'STEAM_LIBRARY_HIDDEN'
    ? t('settings.external.steam.retry')
    : t('settings.external.steam.loadButton')
))

async function submit() {
  const value = profile.value.trim()
  if (!value || importStore.loading) return
  await importStore.previewSteam(value)
}
</script>

<template>
  <n-space
    vertical
    :size="16"
  >
    <n-card
      :title="t('settings.external.steam.title')"
      size="small"
    >
      <n-space
        vertical
        :size="12"
      >
        <n-text>
          {{ t('settings.external.steam.instruction') }}
        </n-text>
        <n-a
          :href="steamPrivacyUrl"
          target="_blank"
          rel="noopener noreferrer"
        >
          {{ t('settings.external.steam.privacyLink') }}
        </n-a>
      </n-space>
    </n-card>

    <template v-if="importStore.preview && importStore.preview.total > 0">
      <import-preview @back="importStore.backToInput()" />
    </template>

    <template v-else-if="importStore.preview">
      <n-card size="small">
        <n-empty :description="t('settings.external.steam.emptyDescription')">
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
          {{ t('settings.external.steam.profileLabel') }}
        </n-text>
        <n-input
          v-model:value="profile"
          :placeholder="t('settings.external.steam.profilePlaceholder')"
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
