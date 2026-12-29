<script setup>
import {
  NButton,
  NH3
} from 'naive-ui'
import OpenIcon from 'phosphor-vue/dist/esm/components/PhList.vue.js'
import CloseIcon from 'phosphor-vue/dist/esm/components/PhCaretLeft.vue.js'
import LyBrandLogo from '@/components/base/ly-logo/LyBrandLogo.vue'
import { useMenuStore } from '@/stores/menu.store'
import { useGridStore } from '@/stores/grid.store'
import { useI18n } from 'vue-i18n'

const { t } = useI18n()
const menuStore = useMenuStore()
const gridStore = useGridStore()
</script>

<template>
  <n-h3
    v-if="gridStore.screenLargerThen('s')"
    class="m-0 mr-auto pl-2 no-select ly-logo"
    @click="menuStore.closeMenu"
  >
    <router-link
      :to="{ name: 'Start' }"
      class="ly-logo__link"
      aria-label="Listify"
    >
      <ly-brand-logo alt="" />
    </router-link>
  </n-h3>
  <n-button
    v-else
    quaternary
    circle
    size="large"
    class="mr-auto"
    :aria-label="t('common.menu')"
    @click="menuStore.toggleMenu"
  >
    <template #icon>
      <open-icon
        v-if="menuStore.collapsed"
        weight="bold"
      />
      <close-icon
        v-else
        weight="bold"
      />
    </template>
  </n-button>
</template>

<style lang="scss" scoped>
.ly-logo {
  --ly-brand-logo-height: 26px;

  &__link {
    display: inline-flex;
    align-items: center;
    border-radius: 4px;
    text-decoration: none;
    transition: opacity 0.2s ease;

    &:hover {
      opacity: 0.82;
    }

    &:focus-visible {
      outline: 2px solid var(--n-color-target, currentColor);
      outline-offset: 4px;
    }
  }
}
</style>
