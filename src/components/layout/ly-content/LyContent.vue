<script setup>
import {
  ref,
  computed,
  onMounted
} from 'vue'
import {
  RouterView,
  useRoute,
  useRouter
} from 'vue-router'
import {
  NSpace,
  NLayoutContent,
  NGrid,
  NGridItem,
  NButton,
  NSpin,
  useDialog
} from 'naive-ui'
import DeleteIcon from 'phosphor-vue/dist/esm/components/PhTrashSimple.vue.js'
import { renderIcon } from '@/utils/render-icon'
import LyTitle from '@/components/base/ly-title/LyTitle.vue'
import LySort from '@/features/records/components/ly-sort/LySort.vue'
import LyScroller from '@/components/base/ly-scroller/LyScroller.vue'
import LyFooter from '@/components/layout/ly-footer/LyFooter.vue'
import LyCustomListVisibility from '@/features/start/components/ly-custom-lists/LyCustomListVisibility.vue'
import LyCategoryVisibility from '@/features/records/components/ly-category-visibility/LyCategoryVisibility.vue'
import { useMenuStore } from '@/stores/menu.store'
import { useGridStore } from '@/stores/grid.store'
import {
  CATEGORIES,
  useRecordsStore
} from '@/stores/records.store'
import { useI18n } from 'vue-i18n'
import { setScrollContentToTop } from '@/router'
import { useAuthStore } from '@/stores/auth.store'
import { prefersReducedMotion } from '@/utils/motion'

const { t } = useI18n()
const menuStore = useMenuStore()
const gridStore = useGridStore()
const recordsStore = useRecordsStore()
const route = useRoute()
const router = useRouter()
const dialog = useDialog()
const authStore = useAuthStore()

const contentRef = ref(null)

const isCategoryPage = computed(() => CATEGORIES.includes(route.meta.tag))

/* Only pages that read the collection wait for it; settings tabs like Appearance, Import, MCP and
   About paint as soon as the session is known while the collection keeps loading in the background. */
const contentReady = computed(() => (
  authStore.isInitialized &&
  Boolean(authStore.user) &&
  (route.meta.needsRecords !== true || recordsStore.hasLoaded)
))

function goToProfileSettings() {
  router.push({ name: 'SettingsProfile' })
}

function scrollBehavior() {
  return prefersReducedMotion() ? 'auto' : 'smooth'
}

function scrollContentToTop() {
  contentRef.value?.scrollTo({
    top: 0,
    behavior: 'auto' 
  })
}

onMounted(() => {
  setScrollContentToTop(scrollContentToTop)
})

/**
 * @function updateScroll
 * @description Updates the global scroll position in the grid store
 * @param {Event} event - Scroll event
 */
function updateScroll(event) {
  gridStore.scrollPosition = (event.target).scrollTop
}

/**
 * @function confirmDeleteList
 * @description Shows a confirmation dialog before deleting a custom list
 */
function confirmDeleteList() {
  const list = recordsStore.getCustomList(route.params.id)
  dialog.warning({
    title: t('common.confirmAction'),
    content: t('customLists.deleteConfirm', { name: list?.name }),
    positiveText: t('common.delete'),
    negativeText: t('common.cancel'),
    onPositiveClick: async () => {
      await recordsStore.deleteCustomList(route.params.id)
      router.push('/start')
    },
  })
}
</script>

<template>
  <n-layout-content
    ref="contentRef"
    has-sider
    :class="{ 'ly-content--dimmed' : !menuStore.collapsed }"
    :native-scrollbar="true"
    :scrollbar-props="{ trigger: 'none' }"
    class="ly-content"
    @click="menuStore.closeMenu"
    @scroll="updateScroll($event)"
  >
    <!-- begin::Content Layout -->
    <n-grid
      item-responsive
      responsive="screen"
      :x-gap="12"
      :y-gap="8"
      :cols="6"
      class="pt-2 pt-s-10 px-4"
    >
      <n-grid-item
        span="6 s:4 l:4"
        offset="0 s:1 l:1"
        class="ly-grid"
      >
        <!-- begin::Top Header (Title+Sort) -->
        <n-space
          v-if="!route.meta.hideHeader"
          justify="space-between"
          :wrap-item="false"
          align="center"
          class="w-100 mb-6"
        >
          <ly-title />
          <n-space
            v-if="isCategoryPage"
            align="center"
            :size="8"
            :wrap-item="false"
          >
            <ly-category-visibility :category="route.meta.tag" />
            <ly-sort />
          </n-space>
          <ly-sort v-else-if="!route.meta.isCustom && route.meta.tag !== 'about' && route.meta.tag !== 'start' && route.meta.tag !== 'settings'" />
          <n-button
            v-else-if="route.meta.tag === 'start'"
            secondary
            @click="goToProfileSettings"
          >
            {{ t('publicProfile.shareButton') }}
          </n-button>
          <n-space
            v-else-if="route.meta.isCustom"
            align="center"
            :size="8"
            :wrap-item="false"
          >
            <ly-custom-list-visibility :list-id="route.params.id" />
            <n-button
              secondary
              type="error"
              :render-icon="renderIcon(DeleteIcon)"
              @click="confirmDeleteList"
            >
              {{ t('common.delete') }}
            </n-button>
          </n-space>
        </n-space>
        <!-- end::Top Header -->

        <!-- begin::Main View -->
        <n-spin
          v-if="!contentReady"
          size="large"
          class="mx-auto my-16"
        />
        <router-view v-else />
        <!-- end::Main View -->

        <ly-footer />
      </n-grid-item>
    </n-grid>
    <!-- end::Content Layout -->

    <ly-scroller
      @scroll-top="contentRef?.scrollTo({ top: 0, behavior: scrollBehavior() })"
      @scroll-bottom="contentRef?.scrollTo({ top: 999999999, behavior: scrollBehavior() })"
    />
  </n-layout-content>
</template>

<style lang="scss" scoped>
@media screen and (min-width: 1280px) {
  .ly-content {
    &::before {
      content: '';
      display: block;
      position: absolute;
      top: 0;
      right: 0;
      width: 100%;
      height: 100%;
      background-color: transparent;
      transition: transition(background-color);
      z-index: -1;
    }

    &--dimmed {
      &::before {
        z-index: 1;
        background-color: rgba(0, 0, 0, 0.4);
      }
    }
  }
}

.ly-grid {
  display: flex;
  flex-direction: column;
}
</style>
