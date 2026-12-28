<script setup>
import {
  computed,
  h
} from 'vue'
import {
  NDropdown,
  NButton,
  NIcon
} from 'naive-ui'
import { useI18n } from 'vue-i18n'
import { useThemeStore } from '@/stores/theme.store'

const {
  locale, t
} = useI18n()
const themeStore = useThemeStore()

const flagMap = {
  en: 'gb', // English
  es: 'es', // Spanish
  fr: 'fr', // French
  ru: 'ru', // Russian
  de: 'de', // German
  pl: 'pl', // Polish
  uk: 'ua', // Ukrainian
  ro: 'ro', // Romanian
}

const renderFlag = (countryCode) => {
  return () => h(NIcon, null, {default: () => h('span', { class: `fi fi-${countryCode} fis rounded-circle d-block` })})
}

const options = [
  {
    label: 'English',
    key: 'en',
    icon: renderFlag(flagMap.en) 
  },
  {
    label: 'Español',
    key: 'es',
    icon: renderFlag(flagMap.es) 
  },
  {
    label: 'Français',
    key: 'fr',
    icon: renderFlag(flagMap.fr) 
  },
  {
    label: 'Русский',
    key: 'ru',
    icon: renderFlag(flagMap.ru) 
  },
  {
    label: 'Deutsch',
    key: 'de',
    icon: renderFlag(flagMap.de) 
  },
  {
    label: 'Polski',
    key: 'pl',
    icon: renderFlag(flagMap.pl) 
  },
  {
    label: 'Українська',
    key: 'uk',
    icon: renderFlag(flagMap.uk) 
  },
  {
    label: 'Română',
    key: 'ro',
    icon: renderFlag(flagMap.ro) 
  }
]

const currentFlag = computed(() => flagMap[locale.value] || flagMap.en)

const handleSelect = (key) => {
  themeStore.setLocale(key)
}
</script>

<template>
  <n-dropdown
    trigger="click"
    placement="bottom-end"
    :options="options"
    :value="locale"
    size="small"
    @select="handleSelect"
  >
    <n-button
      quaternary
      circle
      :aria-label="t('settings.appearance.language.title')"
    >
      <template #icon>
        <n-icon>
          <span :class="['fi', `fi-${currentFlag}`, 'fis', 'rounded-circle', 'd-block']" />
        </n-icon>
      </template>
    </n-button>
  </n-dropdown>
</template>
