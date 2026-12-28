<script setup>
import {computed} from 'vue'
import {
  useRoute,
  useRouter,
  RouterView
} from 'vue-router'
import {useI18n} from 'vue-i18n'
import {
  NButton,
  NIcon,
  NTabs,
  NTab
} from 'naive-ui'
import ProfileIcon from 'phosphor-vue/dist/esm/components/PhUserCircle.vue.js'
import AppearanceIcon from 'phosphor-vue/dist/esm/components/PhPalette.vue.js'
import PrivacyIcon from 'phosphor-vue/dist/esm/components/PhShieldCheck.vue.js'
import ImportIcon from 'phosphor-vue/dist/esm/components/PhDownloadSimple.vue.js'
import ExportIcon from 'phosphor-vue/dist/esm/components/PhExport.vue.js'
import McpIcon from 'phosphor-vue/dist/esm/components/PhRobot.vue.js'
import { useGridStore } from '@/stores/grid.store'
import { preloadRouteByName } from '@/router'

const { t } = useI18n()
const route = useRoute()
const router = useRouter()
const gridStore = useGridStore()

const sections = computed(() => [
  {
    name: 'SettingsProfile',
    label: t('settings.navigation.profile'),
    icon: ProfileIcon,
  },
  {
    name: 'SettingsAppearance',
    label: t('settings.navigation.appearance'),
    icon: AppearanceIcon,
  },
  {
    name: 'SettingsPrivacy',
    label: t('settings.navigation.privacy'),
    icon: PrivacyIcon,
  },
  {
    name: 'SettingsImport',
    label: t('settings.navigation.import'),
    icon: ImportIcon,
  },
  {
    name: 'SettingsExport',
    label: t('settings.navigation.export'),
    icon: ExportIcon,
  },
  {
    name: 'SettingsMcp',
    label: t('settings.navigation.mcp'),
    icon: McpIcon,
  },
])

const activeName = computed(() => (
  sections.value.some(section => section.name === route.name)
    ? route.name
    : 'SettingsProfile'
))

const isDesktop = computed(() => gridStore.screenLargerThen('l'))

function goTo(name) {
  if (route.name !== name) router.push({ name })
}
</script>

<template>
  <div class="settings-page">
    <!-- begin::Desktop Layout -->
    <div
      v-if="isDesktop"
      class="settings-layout"
    >
      <nav class="settings-nav">
        <n-button
          v-for="section in sections"
          :key="section.name"
          block
          class="settings-nav__item"
          :secondary="activeName === section.name"
          :quaternary="activeName !== section.name"
          @mouseenter="preloadRouteByName(section.name)"
          @pointerdown="preloadRouteByName(section.name)"
          @focus="preloadRouteByName(section.name)"
          @click="goTo(section.name)"
        >
          <template #icon>
            <n-icon :component="section.icon" />
          </template>
          {{ section.label }}
        </n-button>
      </nav>
      <div class="settings-content">
        <router-view />
      </div>
    </div>
    <!-- end::Desktop Layout -->

    <!-- begin::Mobile Layout -->
    <div
      v-else
      class="settings-mobile"
    >
      <n-tabs
        :value="activeName"
        type="line"
        @update:value="goTo"
      >
        <n-tab
          v-for="section in sections"
          :key="section.name"
          :name="section.name"
        >
          {{ section.label }}
        </n-tab>
      </n-tabs>
      <div class="settings-content">
        <router-view />
      </div>
    </div>
    <!-- end::Mobile Layout -->
  </div>
</template>

<style scoped lang="scss">
.settings-layout {
  display: grid;
  grid-template-columns: 280px minmax(0, 1fr);
  gap: 24px;
  align-items: start;
}

.settings-nav {
  display: flex;
  flex-direction: column;
  gap: 4px;

  &__item {
    justify-content: flex-start;
  }
}

.settings-content {
  min-width: 0;
  padding-bottom: 32px;
}

.settings-mobile {
  .settings-content {
    margin-top: 16px;
  }
}
</style>
