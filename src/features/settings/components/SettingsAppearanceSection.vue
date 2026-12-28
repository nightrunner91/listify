<script setup>
import { computed } from 'vue'
import {
  NCard,
  NSpace,
  NText,
  NIcon,
  NSwitch,
  NDivider
} from 'naive-ui'
import LightIcon from 'phosphor-vue/dist/esm/components/PhSun.vue.js'
import DarkIcon from 'phosphor-vue/dist/esm/components/PhMoon.vue.js'
import SystemIcon from 'phosphor-vue/dist/esm/components/PhMonitor.vue.js'
import CheckIcon from 'phosphor-vue/dist/esm/components/PhCheck.vue.js'
import { useI18n } from 'vue-i18n'
import { useThemeStore } from '@/stores/theme.store'

const {
  t, locale 
} = useI18n()
const themeStore = useThemeStore()

const themeOptions = [
  {
    key: 'light',
    labelKey: 'common.light',
    icon: LightIcon
  },
  {
    key: 'dark',
    labelKey: 'common.dark',
    icon: DarkIcon
  },
  {
    key: 'system',
    labelKey: 'common.system',
    icon: SystemIcon
  }
]

const languageOptions = [
  {
    code: 'en',
    label: 'English',
    flag: 'gb' 
  },
  {
    code: 'es',
    label: 'Español',
    flag: 'es' 
  },
  {
    code: 'fr',
    label: 'Français',
    flag: 'fr' 
  },
  {
    code: 'ru',
    label: 'Русский',
    flag: 'ru' 
  },
  {
    code: 'de',
    label: 'Deutsch',
    flag: 'de' 
  },
  {
    code: 'pl',
    label: 'Polski',
    flag: 'pl' 
  },
  {
    code: 'uk',
    label: 'Українська',
    flag: 'ua' 
  },
  {
    code: 'ro',
    label: 'Română',
    flag: 'ro' 
  }
]

const currentLocale = computed(() => locale.value)

function setTheme(mode) {
  themeStore.setTheme(mode)
}

function setLocale(code) {
  themeStore.setLocale(code)
}

function setReduceMotion(value) {
  themeStore.setReduceMotion(value)
}
</script>

<template>
  <n-card
    :title="t('settings.appearance.title')"
    size="medium"
  >
    <n-space
      vertical
      :size="24"
    >
      <n-text depth="3">
        {{ t('settings.appearance.description') }}
      </n-text>

      <!-- begin::Theme -->
      <section class="appearance-section">
        <div class="appearance-section__head">
          <n-text class="appearance-section__title">
            {{ t('settings.appearance.theme.title') }}
          </n-text>
          <n-text
            depth="3"
            class="fz-12"
          >
            {{ t('settings.appearance.theme.description') }}
          </n-text>
        </div>

        <div
          class="appearance-options appearance-options--theme"
          role="radiogroup"
          :aria-label="t('settings.appearance.theme.title')"
        >
          <button
            v-for="option in themeOptions"
            :key="option.key"
            type="button"
            class="appearance-option"
            :class="{ 'is-active': themeStore.themeMode === option.key }"
            role="radio"
            :aria-checked="themeStore.themeMode === option.key"
            @click="setTheme(option.key)"
          >
            <n-icon
              :component="option.icon"
              :size="20"
              class="appearance-option__icon"
            />
            <span class="appearance-option__label">{{ t(option.labelKey) }}</span>
            <n-icon
              v-if="themeStore.themeMode === option.key"
              :component="CheckIcon"
              :size="16"
              class="appearance-option__check"
            />
          </button>
        </div>
      </section>
      <!-- end::Theme -->

      <n-divider class="my-0" />

      <!-- begin::Language -->
      <section class="appearance-section">
        <div class="appearance-section__head">
          <n-text class="appearance-section__title">
            {{ t('settings.appearance.language.title') }}
          </n-text>
          <n-text
            depth="3"
            class="fz-12"
          >
            {{ t('settings.appearance.language.description') }}
          </n-text>
        </div>

        <div
          class="appearance-options appearance-options--language"
          role="radiogroup"
          :aria-label="t('settings.appearance.language.title')"
        >
          <button
            v-for="option in languageOptions"
            :key="option.code"
            type="button"
            class="appearance-option"
            :class="{ 'is-active': currentLocale === option.code }"
            role="radio"
            :aria-checked="currentLocale === option.code"
            :lang="option.code"
            @click="setLocale(option.code)"
          >
            <span
              class="appearance-option__flag fi fis"
              :class="`fi-${option.flag}`"
              aria-hidden="true"
            />
            <span class="appearance-option__label">{{ option.label }}</span>
            <n-icon
              v-if="currentLocale === option.code"
              :component="CheckIcon"
              :size="16"
              class="appearance-option__check"
            />
          </button>
        </div>
      </section>
      <!-- end::Language -->

      <n-divider class="my-0" />

      <!-- begin::Animations -->
      <section class="appearance-section">
        <div class="appearance-motion">
          <div class="appearance-section__head">
            <n-text class="appearance-section__title">
              {{ t('settings.appearance.motion.title') }}
            </n-text>
            <n-text
              depth="3"
              class="fz-12"
            >
              {{ t('settings.appearance.motion.description') }}
            </n-text>
          </div>

          <n-space
            align="center"
            :size="12"
            :wrap-item="false"
            class="appearance-motion__control"
          >
            <n-text class="fz-14">
              {{ t('settings.appearance.motion.disable') }}
            </n-text>
            <n-switch
              :value="themeStore.reduceMotion"
              :aria-label="t('settings.appearance.motion.disable')"
              @update:value="setReduceMotion"
            />
          </n-space>
        </div>
      </section>
      <!-- end::Animations -->

      <n-text
        depth="3"
        class="fz-12"
      >
        {{ t('settings.appearance.autoSaved') }}
      </n-text>
    </n-space>
  </n-card>
</template>

<style scoped lang="scss">
.appearance-section {
  display: flex;
  flex-direction: column;
  gap: 14px;

  &__head {
    display: flex;
    flex-direction: column;
    gap: 4px;
  }

  &__title {
    font-size: 15px;
    font-weight: 500;
  }
}

.appearance-options {
  display: grid;
  gap: 10px;

  &--theme {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }

  &--language {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }
}

.appearance-option {
  position: relative;
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
  padding: 12px 14px;
  border: 1px solid var(--n-border-color);
  border-radius: 6px;
  background: var(--n-color);
  color: var(--n-text-color);
  font: inherit;
  font-size: 14px;
  text-align: left;
  cursor: pointer;
  transition: border-color 0.2s ease, background-color 0.2s ease;

  &:hover {
    border-color: var(--n-color-target);
  }

  &:focus-visible {
    outline: 2px solid var(--n-primary-color);
    outline-offset: 2px;
  }

  &.is-active {
    border-color: var(--n-primary-color);
    background: color-mix(in srgb, var(--n-primary-color) 8%, var(--n-color));
  }

  &__icon {
    flex: none;
    opacity: 0.8;
  }

  &__flag {
    flex: none;
    width: 18px;
    height: 18px;
    border-radius: 50%;
  }

  &__label {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  &__check {
    flex: none;
    margin-left: auto;
    color: var(--n-primary-color);
  }
}

.appearance-motion {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20px;

  &__control {
    flex: none;
  }
}

@media (max-width: 900px) {
  .appearance-options--language {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 640px) {
  .appearance-options--theme {
    grid-template-columns: minmax(0, 1fr);
  }

  .appearance-motion {
    align-items: flex-start;
    flex-direction: column;
    gap: 12px;
  }
}
</style>
