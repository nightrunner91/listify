<script setup>
import {
  computed,
  defineAsyncComponent,
  onBeforeMount,
  ref,
  watch
} from 'vue'
import { useI18n } from 'vue-i18n'
import { useThemeStore } from '@/stores/theme.store'
import { useGridStore } from '@/stores/grid.store'
import { useRecordsStore } from '@/stores/records.store'
import AppProvider from './AppProvider.vue'
import LyNotifications from '@/components/layout/ly-notifications/LyNotifications.vue'
import { loadCabinetLayout } from '@/components/layout/ly-cabinet-layout/load'

/* Public and auth screens never draw the cabinet frame, so keep its header, sider, content and
   controls out of their initial chunk. main.js and the router await the same loader first, so the
   frame is already resolved when a protected route mounts instead of popping in a chunk later. */
const LyCabinetLayout = defineAsyncComponent(loadCabinetLayout)

import { useRoute } from 'vue-router'
import { useAuthStore } from '@/stores/auth.store'

const themeStore = useThemeStore()
const gridStore = useGridStore()
const recordsStore = useRecordsStore()
const authStore = useAuthStore()
const route = useRoute()
const {
  t, locale 
} = useI18n()

const isReady = ref(false)
const isBlankLayout = computed(() => route.meta.layout === 'blank')

onBeforeMount(() => {
  gridStore.watchWindowSizes()
  isReady.value = true
})

/* Restore the account settings only after the session check has a token; doing it before that
   guessed a stored user, sent an anonymous /settings request and triggered an extra 401 refresh. */
watch(
  () => authStore.isInitialized,
  initialized => {
    if (initialized) themeStore.restoreTheme()
  },
  { immediate: true }
)

/* The layout paints immediately; the content area waits for auth and then shows a spinner while
   the signed-in collection is restored in the background. */
const recordsRequested = ref(false)
watch(
  [() => authStore.isInitialized, () => authStore.user, () => route.meta.requiresAuth],
  ([initialized, user, requiresAuth]) => {
    if (!initialized || !user || requiresAuth === false) return
    if (recordsRequested.value || recordsStore.hasLoaded) return
    recordsRequested.value = true
    recordsStore.restoreRecords()
  },
  { immediate: true }
)

// Global Title Management
watch(
  [() => route.path, locale],
  () => {
    // Public pages set their own title once their data is loaded.
    if (route.meta.isPublic) return

    let title = 'Listify'
    if (route.meta.title) {
      const translatedTitle = t(route.meta.title)
      if (route.meta.tag !== 'start') {
        title = `${translatedTitle} - Listify`
      } else {
        title = translatedTitle
      }
    }
    document.title = title
  },
  { immediate: true }
)
</script>

<template>
  <app-provider v-if="isReady">
    <!-- begin::Blank Layout -->
    <router-view v-if="isBlankLayout" />
    <!-- end::Blank Layout -->

    <!-- begin::Authenticated Layout -->
    <ly-cabinet-layout v-else-if="route.meta.requiresAuth === true" />
    <!-- end::Authenticated Layout -->
    
    <!-- begin::Public Layout -->
    <router-view v-else />
    <!-- end::Public Layout -->

    <ly-notifications />
  </app-provider>
</template>
