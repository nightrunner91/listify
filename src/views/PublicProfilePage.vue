<script setup>
import {
  ref,
  computed,
  watch,
  nextTick,
  onMounted
} from 'vue'
import {
  useRoute,
  useRouter
} from 'vue-router'
import { useI18n } from 'vue-i18n'
import {
  NAvatar,
  NButton,
  NCard,
  NEmpty,
  NIcon,
  NInput,
  NLayoutFooter,
  NLayoutHeader,
  NList,
  NListItem,
  NModal,
  NSelect,
  NSpace,
  NSpin,
  NTab,
  NTag,
  NTabs,
  NText,
  useThemeVars
} from 'naive-ui'
import {
  PhArrowRight as ArrowIcon,
  PhClockCounterClockwise as ActivityIcon,
  PhListBullets as ListsIcon,
  PhMagnifyingGlass as SearchIcon
} from 'phosphor-vue'
import LyRecord from '@/features/records/components/ly-record/LyRecord.vue'
import LyGithub from '@/components/base/ly-github/LyGithub.vue'
import LyVersion from '@/components/base/ly-version/LyVersion.vue'
import LyScroller from '@/components/base/ly-scroller/LyScroller.vue'
import LyPublicActivity from '@/components/base/ly-public-activity/LyPublicActivity.vue'
import { darkThemeOverrides } from '@/theme.config.js'
import {
  CATEGORIES, CATEGORY_ICONS, sortRecords
} from '@/stores/records.store'
import { avatarUrl as buildAvatarUrl } from '@/utils/avatar'

const PAGE_SIZE = 40

const {
  t, locale
} = useI18n()
const route = useRoute()
const router = useRouter()
const themeVars = useThemeVars()

/** @description Back to the public landing page, outside the app's hash router */
const goHome = () => { window.location.assign('/') }

const logoColor = darkThemeOverrides.Categories.startColor

const profileData = ref(null)
const loading = ref(true)
const error = ref(null)

/** @description Records sorted by status (label) and title */
const sortedRecords = computed(() => {
  if (!profileData.value?.records) return {}

  const sorted = {}
  for (const cat of CATEGORIES) {
    const list = profileData.value.records[cat] || []
    sorted[cat] = sortRecords(list, 'label')
  }
  return sorted
})

/** @description Categories that have at least one record */
const nonEmptyCategories = computed(() => {
  if (!profileData.value?.records) return []
  return CATEGORIES.filter(cat => {
    const recs = sortedRecords.value[cat]
    return recs && recs.length > 0
  })
})

/** @description Public non-empty custom lists ordered by creation date */
const publicLists = computed(() => {
  const lists = profileData.value?.customLists || []
  return [...lists]
    .filter(list => (list.records || []).length > 0)
    .sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt))
})

/** @description Whether the user has any activities */
const hasActivities = computed(() => {
  return profileData.value?.activities && profileData.value.activities.length > 0
})

const totalRecords = computed(() => {
  return nonEmptyCategories.value.reduce((sum, cat) => sum + (sortedRecords.value[cat]?.length || 0), 0)
})

/** @description Avatar URL derived from user profile settings */
const avatarUrl = computed(() => buildAvatarUrl(profileData.value?.user))

const userColor = computed(() => profileData.value?.user?.backgroundColor || logoColor)

/** @description Dynamic text color for header to maintain contrast */
const headerTextColor = computed(() => {
  const bg = userColor.value
  if (!bg) return '#ffffff'

  const hex = bg.replace('#', '')
  const r = parseInt(hex.substr(0, 2), 16)
  const g = parseInt(hex.substr(2, 2), 16)
  const b = parseInt(hex.substr(4, 2), 16)

  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255
  return luminance > 0.5 ? '#000000' : '#ffffff'
})

/** @description Native NaiveUI tag color matching the hero contrast */
const statChipColor = computed(() => ({
  color: headerTextColor.value === '#000000' ? 'rgba(0, 0, 0, 0.1)' : 'rgba(255, 255, 255, 0.18)',
  textColor: headerTextColor.value
}))

/** @description Month and year the profile was created, in the current locale */
const memberSince = computed(() => {
  const createdAt = profileData.value?.user?.createdAt
  if (!createdAt) return ''
  return new Intl.DateTimeFormat(locale.value, {
    month: 'long',
    year: 'numeric'
  }).format(new Date(createdAt))
})

const categoryColor = (category) => {
  const colors = darkThemeOverrides.Categories
  return colors[`${category}Color`] || colors.customColor
}

const statChips = computed(() => {
  if (!profileData.value) return []
  const chips = []
  if (totalRecords.value > 0) {
    chips.push(t('publicProfile.records', { count: totalRecords.value }))
  }
  if (nonEmptyCategories.value.length > 0) {
    chips.push(t('publicProfile.categoriesCount', { count: nonEmptyCategories.value.length }))
  }
  if (publicLists.value.length > 0) {
    chips.push(t('publicProfile.listsCount', { count: publicLists.value.length }))
  }
  return chips
})

const tabs = computed(() => {
  const items = nonEmptyCategories.value.map(cat => ({
    name: cat,
    label: t(`categories.${cat}`),
    icon: CATEGORY_ICONS[cat],
    color: categoryColor(cat)
  }))

  if (publicLists.value.length > 0) {
    items.push({
      name: 'lists',
      label: t('publicProfile.listsTitle'),
      icon: ListsIcon,
      color: darkThemeOverrides.Categories.customColor
    })
  }

  if (hasActivities.value) {
    items.push({
      name: 'activity',
      label: t('publicProfile.activityTitle'),
      icon: ActivityIcon,
      color: logoColor
    })
  }

  return items
})

const availableTabNames = computed(() => tabs.value.map(tab => tab.name))

/**
 * @function fetchPublicProfile
 * @description Fetches the public profile data from the API (no auth required)
 */
async function fetchPublicProfile() {
  loading.value = true
  error.value = null
  try {
    let apiBase = import.meta.env.VITE_API_URL || (import.meta.env.DEV ? 'http://localhost:3001/api' : '')
    if (apiBase && !apiBase.startsWith('http')) apiBase = `https://${apiBase}`
    if (apiBase.endsWith('/')) apiBase = apiBase.slice(0, -1)
    if (apiBase && !apiBase.endsWith('/api')) apiBase = `${apiBase}/api`

    const response = await fetch(`${apiBase}/public/user/${route.params.identifier}`)
    if (!response.ok) {
      const data = await response.json().catch(() => ({}))
      if (response.status === 404) {
        error.value = data.error === 'PROFILE_PRIVATE' ? 'private' : 'notfound'
      } else {
        error.value = 'notfound'
      }
      return
    }
    profileData.value = await response.json()
    activeTab.value = resolveTabFromQuery()
    resetPaneState()
  } catch (e) {
    console.error('Failed to fetch public profile:', e)
    error.value = 'notfound'
  } finally {
    loading.value = false
    if (profileData.value) nextTick(() => ensureActiveTabVisible())
  }
}

const barRef = ref(null)
const paneRef = ref(null)
const activeTab = ref(null)
const searchQuery = ref('')
const sortKey = ref('label')
const visibleCount = ref(PAGE_SIZE)
const selectedListId = ref(null)
const listVisibleCount = ref(PAGE_SIZE)

const activeCategory = computed(() => {
  return nonEmptyCategories.value.includes(activeTab.value) ? activeTab.value : null
})

const activeCategoryRecords = computed(() => {
  if (!activeCategory.value) return []
  return sortedRecords.value[activeCategory.value] || []
})

const activeCategorySearchPlaceholder = computed(() => {
  if (!activeCategory.value) return ''
  return t('search.placeholder', { name: t(`categories.${activeCategory.value}`) })
})

const sortOptions = computed(() => [
  {
    label: t('store.sorting.status'),
    value: 'label'
  },
  {
    label: t('store.sorting.rating'),
    value: 'score'
  },
  {
    label: t('store.sorting.favourite'),
    value: 'liked'
  },
  {
    label: t('store.sorting.az'),
    value: 'title'
  }
])

const filteredRecords = computed(() => {
  const query = searchQuery.value.trim().toLowerCase()
  const list = query
    ? activeCategoryRecords.value.filter(record => (record.title || '').toLowerCase().includes(query))
    : activeCategoryRecords.value
  return sortRecords(list, sortKey.value)
})

const visibleRecords = computed(() => filteredRecords.value.slice(0, visibleCount.value))

const selectedList = computed(() => {
  return publicLists.value.find(list => list.id === selectedListId.value) || null
})

const listRecords = computed(() => selectedList.value?.records || [])

const visibleListRecords = computed(() => {
  return listRecords.value.slice(0, listVisibleCount.value)
})

function resolveTabFromQuery() {
  const queryTab = typeof route.query.tab === 'string' ? route.query.tab : ''
  if (availableTabNames.value.includes(queryTab)) return queryTab
  return availableTabNames.value[0] || null
}

function resetPaneState() {
  searchQuery.value = ''
  sortKey.value = 'label'
  visibleCount.value = PAGE_SIZE
  selectedListId.value = null
  listVisibleCount.value = PAGE_SIZE
}

function prefersReducedMotion() {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

/**
 * @function alignPaneUnderBar
 * @description Keeps the selected tab's content visible below the sticky bar after switching tabs.
 */
function alignPaneUnderBar() {
  const pane = paneRef.value
  const bar = barRef.value
  if (!pane || !bar) return

  const barHeight = bar.offsetHeight
  const rect = pane.getBoundingClientRect()
  if (rect.top >= barHeight + 8) return

  const paneTop = window.scrollY + rect.top
  window.scrollTo({
    top: Math.max(0, paneTop - barHeight - 12),
    behavior: prefersReducedMotion() ? 'auto' : 'smooth'
  })
}

/** @description Keeps the selected tab visible inside the horizontally scrolling tab rail */
function ensureActiveTabVisible() {
  const rail = barRef.value?.querySelector('.n-tabs-rail')
  const activeEl = rail?.querySelector('.n-tabs-tab--active')
  if (!rail || !activeEl) return

  const left = activeEl.offsetLeft
  const right = left + activeEl.offsetWidth
  if (left < rail.scrollLeft) {
    rail.scrollLeft = left - 12
  } else if (right > rail.scrollLeft + rail.clientWidth) {
    rail.scrollLeft = right - rail.clientWidth + 12
  }
}

function handleTabChange(value) {
  if (value === activeTab.value) return
  activeTab.value = value
  resetPaneState()
  if (route.query.tab !== value) {
    router.replace({
      query: {
        ...route.query,
        tab: value
      }
    })
  }
  nextTick(() => {
    requestAnimationFrame(() => {
      alignPaneUnderBar()
      ensureActiveTabVisible()
    })
  })
}

function openList(list) {
  selectedListId.value = list.id
  listVisibleCount.value = PAGE_SIZE
}

function closeList() {
  selectedListId.value = null
}

function showMoreRecords() {
  visibleCount.value += PAGE_SIZE
}

function showMoreListRecords() {
  listVisibleCount.value += PAGE_SIZE
}

watch(
  () => route.query.tab,
  () => {
    if (!profileData.value) return
    const next = resolveTabFromQuery()
    if (next && next !== activeTab.value) {
      activeTab.value = next
      resetPaneState()
      nextTick(alignPaneUnderBar)
    }
  }
)

watch(searchQuery, () => {
  visibleCount.value = PAGE_SIZE
})

watch(sortKey, () => {
  visibleCount.value = PAGE_SIZE
})

onMounted(() => {
  fetchPublicProfile()
})

watch(
  () => route.params.identifier,
  () => {
    fetchPublicProfile()
  }
)

function scrollToTop() {
  window.scrollTo({
    top: 0,
    behavior: prefersReducedMotion() ? 'auto' : 'smooth'
  })
}

function scrollToBottom() {
  window.scrollTo({
    top: document.documentElement.scrollHeight,
    behavior: prefersReducedMotion() ? 'auto' : 'smooth'
  })
}

// Update page title
watch(
  [() => profileData.value?.user?.username, locale],
  ([username]) => {
    if (profileData.value?.user) {
      const name = username || t('publicProfile.defaultUsername') || 'Listify User'
      document.title = `${name} - Listify`
    }
  },
  { immediate: true }
)
</script>

<template>
  <div class="min-vh-100 d-flex flex-column">
    <!-- begin::Branding Navbar -->
    <n-layout-header
      bordered
      class="public-profile__navbar w-100 d-flex justify-content-center align-items-center h-56"
    >
      <div class="public-profile__navbar-inner d-flex align-items-center justify-content-between w-100 max-w-1200 px-4">
        <div
          class="d-flex fz-20 font-weight-500 no-select cursor-pointer"
          @click="goHome"
        >
          <span :style="{ color: logoColor }">Li</span>
          <n-text depth="2">
            stify
          </n-text>
        </div>
        <router-link
          to="/community"
          class="public-profile__navlink"
        >
          {{ t('publicProfile.viewCommunity') }}
        </router-link>
      </div>
    </n-layout-header>
    <!-- end::Branding Navbar -->

    <!-- begin::Loading State -->
    <n-space
      v-if="loading"
      justify="center"
      :wrap-item="false"
      class="public-content"
    >
      <n-spin size="large" class="mt-16" />
    </n-space>
    <!-- end::Loading State -->

    <!-- begin::Error State -->
    <n-space
      v-else-if="error"
      :wrap-item="false"
      justify="center"
      class="public-content"
    >
      <n-empty
        :description="error === 'private' ? t('publicProfile.profilePrivate') : t('publicProfile.profileNotFound')"
        class="mt-16"
      />
    </n-space>
    <!-- end::Error State -->

    <!-- begin::Profile Content -->
    <template v-else-if="profileData">
      <!-- begin::Hero Section -->
      <section
        class="profile-hero"
        :style="{ backgroundColor: userColor, color: headerTextColor }"
      >
        <div class="profile-hero__inner mx-auto max-w-1200 px-4 px-sm-6">
          <n-avatar
            round
            :size="88"
            :src="avatarUrl"
            class="profile-hero__avatar"
          />
          <div class="profile-hero__body">
            <div class="profile-hero__identity">
              <h1 class="profile-hero__name">
                {{ profileData.user.username || t('publicProfile.defaultUsername') }}
              </h1>
              <div
                v-if="profileData.user.handle || memberSince"
                class="profile-hero__meta"
              >
                <span v-if="profileData.user.handle">@{{ profileData.user.handle }}</span>
                <span
                  v-if="profileData.user.handle && memberSince"
                  class="profile-hero__meta-dot"
                  aria-hidden="true"
                />
                <span v-if="memberSince">{{ t('publicProfile.memberSince', { date: memberSince }) }}</span>
              </div>
            </div>
            <div
              v-if="statChips.length"
              class="profile-hero__stats"
            >
              <n-tag
                v-for="chip in statChips"
                :key="chip"
                size="small"
                :bordered="false"
                :color="statChipColor"
              >
                {{ chip }}
              </n-tag>
            </div>
          </div>
        </div>
      </section>
      <!-- end::Hero Section -->

      <!-- begin::Profile Tabs -->
      <div
        v-if="tabs.length"
        ref="barRef"
        class="profile-bar"
      >
        <div class="profile-bar__inner mx-auto max-w-1200 px-4 px-sm-6">
          <n-tabs
            :value="activeTab"
            type="segment"
            class="profile-tabs"
            @update:value="handleTabChange"
          >
            <n-tab
              v-for="tab in tabs"
              :key="tab.name"
              :name="tab.name"
            >
              <span class="profile-tab">
                <n-icon
                  :component="tab.icon"
                  :size="17"
                  :style="{ color: tab.color }"
                />
                <span class="profile-tab__label">{{ tab.label }}</span>
              </span>
            </n-tab>
          </n-tabs>
        </div>
      </div>
      <!-- end::Profile Tabs -->

      <main class="profile-content mx-auto max-w-1200 px-4 px-sm-6">
        <div
          ref="paneRef"
          class="profile-pane"
        >
          <!-- begin::Category Pane -->
          <template v-if="activeCategory">
            <div class="pane-head">
              <div class="pane-head__title">
                <span
                  class="pane-icon"
                  :style="{ '--pane-color': categoryColor(activeCategory) }"
                >
                  <n-icon
                    :component="CATEGORY_ICONS[activeCategory]"
                    :size="20"
                  />
                </span>
                <h2 class="pane-head__heading">
                  {{ t(`categories.${activeCategory}`) }}
                </h2>
                <n-text
                  depth="3"
                  class="fz-13"
                >
                  {{ t('publicProfile.records', { count: activeCategoryRecords.length }) }}
                </n-text>
              </div>
              <div
                v-if="activeCategoryRecords.length > 6"
                class="pane-controls"
              >
                <n-input
                  v-model:value="searchQuery"
                  clearable
                  size="small"
                  class="pane-controls__search"
                  :placeholder="activeCategorySearchPlaceholder"
                >
                  <template #prefix>
                    <n-icon :component="SearchIcon" />
                  </template>
                </n-input>
                <n-select
                  v-model:value="sortKey"
                  size="small"
                  class="pane-controls__sort"
                  :options="sortOptions"
                />
              </div>
            </div>

            <n-card
              size="small"
              class="records-card"
              :content-style="{ padding: 0 }"
            >
              <n-list
                v-if="visibleRecords.length"
                class="records-list"
              >
                <ly-record
                  v-for="(record, index) in visibleRecords"
                  :key="record.id"
                  :record="record"
                  :index="index"
                  :readonly="true"
                />
              </n-list>
              <n-empty
                v-else
                :description="t('records.searchEmptyDescription')"
                class="py-8"
              />
            </n-card>

            <div
              v-if="filteredRecords.length"
              class="pane-footer"
            >
              <n-text
                depth="3"
                class="fz-12"
              >
                {{ t('publicProfile.shownOf', { shown: visibleRecords.length, total: filteredRecords.length }) }}
              </n-text>
              <n-button
                v-if="visibleRecords.length < filteredRecords.length"
                secondary
                size="small"
                @click="showMoreRecords"
              >
                {{ t('publicProfile.showMore') }}
              </n-button>
            </div>
          </template>
          <!-- end::Category Pane -->

          <!-- begin::Lists Pane -->
          <template v-else-if="activeTab === 'lists'">
            <div class="pane-head">
              <div class="pane-head__title">
                <span
                  class="pane-icon"
                  :style="{ '--pane-color': darkThemeOverrides.Categories.customColor }"
                >
                  <n-icon
                    :component="ListsIcon"
                    :size="20"
                  />
                </span>
                <h2 class="pane-head__heading">
                  {{ t('publicProfile.listsTitle') }}
                </h2>
                <n-text
                  depth="3"
                  class="fz-13"
                >
                  {{ t('publicProfile.listsCount', { count: publicLists.length }) }}
                </n-text>
              </div>
            </div>

            <n-list
              bordered
              hoverable
              class="lists-list"
            >
              <n-list-item
                v-for="list in publicLists"
                :key="list.id"
              >
                <button
                  type="button"
                  class="list-row"
                  @click="openList(list)"
                >
                  <span class="list-row__name">{{ list.name }}</span>
                  <span class="list-row__meta">
                    <n-text
                      depth="3"
                      class="fz-13"
                    >
                      {{ t('publicProfile.listItems', { count: list.records.length }) }}
                    </n-text>
                    <n-icon :component="ArrowIcon" :size="16" />
                  </span>
                </button>
              </n-list-item>
            </n-list>
          </template>
          <!-- end::Lists Pane -->

          <!-- begin::Activity Pane -->
          <template v-else-if="activeTab === 'activity'">
            <div class="pane-head">
              <div class="pane-head__title">
                <span
                  class="pane-icon"
                  :style="{ '--pane-color': logoColor }"
                >
                  <n-icon
                    :component="ActivityIcon"
                    :size="20"
                  />
                </span>
                <h2 class="pane-head__heading">
                  {{ t('publicProfile.activityTitle') }}
                </h2>
              </div>
            </div>

            <n-card
              class="activity-card"
              :content-style="{ padding: '20px 20px 12px' }"
            >
              <ly-public-activity :activities="profileData.activities" />
            </n-card>
          </template>
          <!-- end::Activity Pane -->

          <!-- begin::Empty State -->
          <n-empty
            v-else
            :description="t('publicProfile.noActivity')"
            class="py-16"
          />
          <!-- end::Empty State -->
        </div>
      </main>
    </template>
    <!-- end::Profile Content -->

    <ly-scroller
      @scroll-top="scrollToTop"
      @scroll-bottom="scrollToBottom"
    />

    <n-layout-footer class="mt-auto px-4">
      <div class="profile-footer__inner mx-auto py-4 max-w-1200">
        <n-space
          :wrap-item="false"
          align="center"
          justify="space-between"
          class="h-100 w-100"
        >
          <ly-version />
          <ly-github />
        </n-space>
      </div>
    </n-layout-footer>

    <!-- begin::List Detail Modal -->
    <n-modal
      :show="!!selectedList"
      preset="card"
      transform-origin="mouse"
      to="body"
      :title="selectedList?.name || ''"
      :style="{ width: 'min(720px, calc(100vw - 24px))' }"
      @update:show="closeList"
    >
      <template v-if="selectedList">
        <n-list
          v-if="visibleListRecords.length"
          :show-divider="true"
          class="list-modal__list"
        >
          <n-list-item
            v-for="(item, index) in visibleListRecords"
            :key="item.id"
          >
            <template #prefix>
              <span class="list-modal__index">{{ index + 1 }}</span>
            </template>
            <span class="list-modal__title">{{ item.title }}</span>
          </n-list-item>
        </n-list>
        <n-empty
          v-else
          :description="t('records.searchEmptyDescription')"
          class="py-8"
        />

        <div
          v-if="listRecords.length > PAGE_SIZE"
          class="list-modal__footer"
        >
          <n-text
            depth="3"
            class="fz-12"
          >
            {{ t('publicProfile.shownOf', { shown: visibleListRecords.length, total: listRecords.length }) }}
          </n-text>
          <n-button
            v-if="visibleListRecords.length < listRecords.length"
            secondary
            size="small"
            @click="showMoreListRecords"
          >
            {{ t('publicProfile.showMore') }}
          </n-button>
        </div>
      </template>
    </n-modal>
    <!-- end::List Detail Modal -->
  </div>
</template>

<style lang="scss" scoped>
.public-content {
  min-height: calc(100vh - 56px - 60px);
}

.public-profile__navbar-inner,
.profile-hero__inner,
.profile-bar__inner,
.profile-content,
.profile-footer__inner {
  box-sizing: border-box;
  width: 100%;
}

.public-profile {
  &__navbar {
    transition: opacity 0.2s ease, background-color 0.2s ease;
  }

  &__navlink {
    color: inherit;
    font-size: 14px;
    text-decoration: none;
    opacity: 0.72;
    transition: opacity 0.2s ease;

    &:hover {
      opacity: 1;
    }

    &:focus-visible {
      outline: 2px solid v-bind('logoColor');
      outline-offset: 3px;
      border-radius: 3px;
    }
  }
}

.profile-hero {
  position: relative;
  overflow: hidden;

  &::before {
    content: '';
    position: absolute;
    inset: 0;
    pointer-events: none;
    background:
      radial-gradient(circle at 14% 18%, rgba(255, 255, 255, 0.18), transparent 46%),
      linear-gradient(135deg, rgba(255, 255, 255, 0.06), rgba(0, 0, 0, 0.08));
  }

  &__inner {
    position: relative;
    display: flex;
    align-items: center;
    gap: 24px;
    padding-top: 36px;
    padding-bottom: 36px;
  }

  &__avatar {
    flex: 0 0 auto;
    background-color: rgba(255, 255, 255, 0.92);
    box-shadow:
      0 0 0 4px color-mix(in srgb, currentColor 24%, transparent),
      0 12px 28px rgba(0, 0, 0, 0.18);
  }

  &__body {
    display: flex;
    flex: 1;
    flex-wrap: wrap;
    align-items: flex-end;
    justify-content: space-between;
    gap: 16px 24px;
    min-width: 0;
  }

  &__identity {
    min-width: 0;
  }

  &__name {
    margin: 0;
    color: inherit;
    font-size: 30px;
    font-weight: 600;
    line-height: 1.15;
    letter-spacing: -0.01em;
    overflow-wrap: anywhere;
  }

  &__meta {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px 10px;
    margin-top: 8px;
    font-size: 14px;
    opacity: 0.82;
  }

  &__meta-dot {
    flex: 0 0 auto;
    width: 3px;
    height: 3px;
    border-radius: 3px;
    background-color: currentColor;
    opacity: 0.55;
  }

  &__stats {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }

}

.profile-bar {
  position: sticky;
  top: 0;
  z-index: 20;
  border-bottom: 1px solid color-mix(in srgb, currentColor 8%, transparent);
  background-color: color-mix(in srgb, v-bind('themeVars.bodyColor') 86%, transparent);
  backdrop-filter: blur(14px);
  -webkit-backdrop-filter: blur(14px);

  &__inner {
    padding-top: 10px;
    padding-bottom: 10px;
  }
}

.profile-tabs {
  :deep(.n-tabs-rail) {
    overflow-x: auto;
    background-color: color-mix(in srgb, currentColor 6%, transparent);
    scrollbar-width: none;
    -ms-overflow-style: none;

    &::-webkit-scrollbar {
      display: none;
    }
  }

  :deep(.n-tabs-tab-wrapper) {
    flex: 0 0 auto;
  }

  :deep(.n-tabs-tab) {
    padding: 7px 16px;
  }
}

.profile-tab {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  white-space: nowrap;

  &__label {
    font-size: 14px;
  }
}

.profile-content {
  padding-top: 24px;
  padding-bottom: 56px;
}

.profile-pane {
  min-height: 280px;
}

.pane-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px 20px;
  margin-bottom: 16px;

  &__title {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 12px;
    min-width: 0;
  }

  &__heading {
    margin: 0;
    color: inherit;
    font-size: 20px;
    font-weight: 600;
    line-height: 1.2;
  }
}

.pane-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 34px;
  height: 34px;
  border-radius: 8px;
  color: var(--pane-color);
  background-color: color-mix(in srgb, var(--pane-color) 14%, transparent);
}

.pane-controls {
  display: flex;
  flex: 1;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
  min-width: 0;

  &__search {
    width: min(260px, 100%);
  }

  &__sort {
    flex: 0 0 auto;
    width: 150px;
  }
}

.records-card {
  overflow: hidden;

  :deep(.n-list) {
    background-color: transparent;
  }
}

.pane-footer {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  margin-top: 12px;
  padding: 0 4px;
  text-align: center;
}

.lists-list {
  overflow: hidden;

  :deep(.n-list-item) {
    padding: 0;
  }
}

.list-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  width: 100%;
  padding: 12px 20px;
  border: 0;
  background: none;
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;

  &__name {
    font-size: 15px;
    font-weight: 500;
    line-height: 1.4;
    overflow-wrap: anywhere;
  }

  &__meta {
    display: inline-flex;
    flex: 0 0 auto;
    align-items: center;
    gap: 8px;

    .n-icon {
      transition: transform 0.2s ease;
    }
  }

  &:hover &__meta .n-icon {
    transform: translateX(3px);
  }

  &:focus-visible {
    outline: 2px solid v-bind('logoColor');
    outline-offset: 4px;
    border-radius: 4px;
  }
}

.activity-card {
  :deep(.n-card__content) {
    padding: 20px 20px 12px;
  }
}

.list-modal {
  &__list {
    max-height: min(520px, 60vh);
    overflow-y: auto;
  }

  &__index {
    display: inline-block;
    width: 24px;
    font-size: 12px;
    font-variant-numeric: tabular-nums;
    text-align: right;
    opacity: 0.45;
  }

  &__title {
    font-size: 14px;
    overflow-wrap: anywhere;
  }

  &__footer {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 8px;
    margin-top: 12px;
    text-align: center;
  }
}

@media (max-width: 640px) {
  .profile-hero {
    &__inner {
      flex-direction: column;
      gap: 14px;
      padding-top: 28px;
      padding-bottom: 28px;
      text-align: center;
    }

    &__body {
      flex-direction: column;
      align-items: center;
      gap: 12px;
    }

    &__name {
      font-size: 24px;
    }

    &__meta,
    &__stats {
      justify-content: center;
    }
  }

  .profile-content {
    padding-top: 20px;
    padding-bottom: 40px;
  }

  .pane-head {
    align-items: flex-start;
  }

  .pane-controls {
    flex: 0 0 100%;
    justify-content: flex-start;
    width: 100%;

    &__search {
      flex: 1;
      width: auto;
      min-width: 0;
    }

    &__sort {
      width: 126px;
    }
  }

  .profile-tabs {
    :deep(.n-tabs-tab) {
      padding: 7px 13px;
    }
  }
}
</style>
