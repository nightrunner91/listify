<script setup>
import {
  computed,
  onMounted,
  ref,
  watch
} from 'vue'
import { useI18n } from 'vue-i18n'
import {
  NAvatar,
  NAvatarGroup,
  NButton,
  NCard,
  NEmpty,
  NIcon,
  NInput,
  NLayoutFooter,
  NLayoutHeader,
  NSelect,
  NSkeleton,
  NSpace,
  NTag,
  NText,
  useMessage,
  useThemeVars
} from 'naive-ui'
import SearchIcon from 'phosphor-vue/dist/esm/components/PhMagnifyingGlass.vue.js'
import UsersIcon from 'phosphor-vue/dist/esm/components/PhUsersThree.vue.js'
import LyBrandLogo from '@/components/base/ly-logo/LyBrandLogo.vue'
import LyGithub from '@/components/base/ly-github/LyGithub.vue'
import LyThemeSwitcher from '@/components/base/ly-theme-switcher/LyThemeSwitcher.vue'
import LyLanguageSwitcher from '@/components/base/ly-language-switcher/LyLanguageSwitcher.vue'
import LyVersion from '@/components/base/ly-version/LyVersion.vue'
import LyMemberCard from '@/features/public/components/LyMemberCard.vue'
import { darkThemeOverrides } from '@/theme.config.js'
import {
  CATEGORIES, CATEGORY_ICONS 
} from '@/stores/records.store'
import { useAuthStore } from '@/stores/auth.store'
import { useThemeStore } from '@/stores/theme.store'
import {
  avatarInitials,
  avatarUrl,
} from '@/utils/avatar'
import { publicGet } from '@/utils/public-api'

const PAGE_SIZE = 48
const logoColor = darkThemeOverrides.Categories.startColor
const emptyCategoryStats = () => Object.fromEntries(CATEGORIES.map(category => [category, 0]))

const {
  t, locale 
} = useI18n()
const message = useMessage()
const authStore = useAuthStore()
const themeStore = useThemeStore()
const themeVars = useThemeVars()

const users = ref([])
const total = ref(0)
const stats = ref({
  totalRecords: 0,
  categories: emptyCategoryStats(),
})
const loading = ref(true)
const loadingMore = ref(false)
const error = ref(null)
const searchQuery = ref('')
const sortKey = ref('activity')

const heroChipColor = {
  color: 'rgba(255, 255, 255, 0.14)',
  textColor: '#ffffff',
  borderColor: 'transparent',
}

const heroAvatarMoreStyle = {
  backgroundColor: '#0b4d59',
  color: '#ffffff',
  fontSize: '12px',
  fontWeight: 600,
}

const goRegister = () => { window.location.assign('/cabinet/#/register') }

const numberFormat = computed(() => new Intl.NumberFormat(locale.value))
const formatNumber = (value) => numberFormat.value.format(Number(value) || 0)
const categoryColor = (category) => themeStore.categoryColor(category)

const categoryTotals = computed(() => stats.value?.categories || emptyCategoryStats())
const statsTotalRecords = computed(() => stats.value?.totalRecords || 0)
const hasStats = computed(() => statsTotalRecords.value > 0)

const statsCategoryList = computed(() => CATEGORIES
  .map(category => ({
    category,
    count: categoryTotals.value[category] || 0,
    color: categoryColor(category),
    icon: CATEGORY_ICONS[category],
  }))
  .filter(item => item.count > 0)
  .sort((a, b) => b.count - a.count))

const topStatsCategories = computed(() => statsCategoryList.value.slice(0, 4))

const statsSegments = computed(() => statsCategoryList.value.map(item => ({
  ...item,
  width: `${Math.max((item.count / statsTotalRecords.value) * 100, 1)}%`,
})))

const heroChips = computed(() => {
  const chips = [t('directory.meta', { count: formatNumber(total.value) })]
  if (hasStats.value) {
    chips.push(t('directory.publicRecords', { count: formatNumber(statsTotalRecords.value) }))
  }
  return chips
})

const sortOptions = computed(() => [
  {
    label: t('directory.sortActive'),
    value: 'activity' 
  },
  {
    label: t('directory.sortRecords'),
    value: 'records' 
  },
  {
    label: t('directory.sortNewest'),
    value: 'newest' 
  },
  {
    label: t('directory.sortName'),
    value: 'name' 
  },
])

function activityTime(user) {
  return user.lastActivityAt ? new Date(user.lastActivityAt).getTime() : 0
}

function compareActivity(a, b) {
  const timeDiff = activityTime(b) - activityTime(a)
  if (timeDiff !== 0) return timeDiff
  return new Date(b.createdAt || 0) - new Date(a.createdAt || 0)
}

const recentUsers = computed(() => [...users.value].sort(compareActivity))
const heroAvatarOptions = computed(() => recentUsers.value.map(user => ({
  src: avatarUrl(user),
  initial: avatarInitials(user),
})))

const filteredUsers = computed(() => {
  const query = searchQuery.value.trim().toLowerCase()
  const list = users.value.filter(user => {
    if (!query) return true
    return (user.username || '').toLowerCase().includes(query)
      || (user.handle || '').toLowerCase().includes(query)
  })

  return list.sort((a, b) => {
    if (sortKey.value === 'records') {
      const diff = (b.totalRecords || 0) - (a.totalRecords || 0)
      return diff !== 0 ? diff : compareActivity(a, b)
    }
    if (sortKey.value === 'newest') {
      return new Date(b.createdAt || 0) - new Date(a.createdAt || 0)
    }
    if (sortKey.value === 'name') {
      const aName = a.username || a.handle || ''
      const bName = b.username || b.handle || ''
      return aName.localeCompare(bName, locale.value, { sensitivity: 'base' })
    }
    return compareActivity(a, b)
  })
})

function statsFromUsers(list) {
  const categories = emptyCategoryStats()
  for (const user of list) {
    for (const category of CATEGORIES) {
      categories[category] += user.counts?.[category] || 0
    }
  }
  return {
    totalRecords: Object.values(categories).reduce((sum, value) => sum + value, 0),
    categories,
  }
}

async function loadDirectory() {
  loading.value = true
  error.value = null
  try {
    const data = await publicGet(`/public/users?limit=${PAGE_SIZE}`)
    users.value = data.users || []
    total.value = data.total || 0
    stats.value = data.stats || statsFromUsers(users.value)
  } catch (err) {
    console.error('Failed to load public collections:', err)
    error.value = 'load'
    users.value = []
    total.value = 0
    stats.value = {
      totalRecords: 0,
      categories: emptyCategoryStats() 
    }
  } finally {
    loading.value = false
  }
}

async function loadMore() {
  if (loadingMore.value || users.value.length >= total.value) return
  loadingMore.value = true
  try {
    const data = await publicGet(`/public/users?limit=${PAGE_SIZE}&offset=${users.value.length}`)
    const known = new Set(users.value.map(user => user.id))
    const nextUsers = (data.users || []).filter(user => !known.has(user.id))
    users.value = [...users.value, ...nextUsers]
    total.value = data.total ?? total.value
    if (data.stats) stats.value = data.stats
  } catch (err) {
    console.error('Failed to load more public collections:', err)
    message.error(t('directory.error'))
  } finally {
    loadingMore.value = false
  }
}

watch(locale, () => {
  document.title = `${t('directory.title')} - Listify`
})

onMounted(() => {
  document.title = `${t('directory.title')} - Listify`
  loadDirectory()
})
</script>

<template>
  <div class="min-vh-100 d-flex flex-column">
    <!-- begin::Branding Navbar -->
    <n-layout-header
      bordered
      class="directory__navbar w-100 d-flex justify-content-center align-items-center h-56"
    >
      <div class="directory__navbar-inner d-flex align-items-center justify-content-between w-100 max-w-1200 px-4 px-sm-6">
        <a
          href="/"
          class="directory__brand no-select"
          aria-label="Listify"
        >
          <ly-brand-logo alt="" />
        </a>
        <div class="directory__actions">
          <ly-theme-switcher />
          <ly-language-switcher />
          <a
            v-if="authStore.user"
            href="/cabinet/#/start"
            class="directory__account"
            :aria-label="t('landing.nav.account')"
            :title="t('landing.nav.account')"
          >
            <n-avatar
              round
              :size="36"
              :src="avatarUrl(authStore.user)"
              :img-props="{ alt: '' }"
            >
              <template #fallback>
                <span class="d-flex align-items-center justify-content-center w-100 h-100">
                  {{ avatarInitials(authStore.user) }}
                </span>
              </template>
            </n-avatar>
          </a>
          <n-space
            v-else
            :wrap-item="false"
            align="center"
            :size="14"
          >
            <a
              href="/cabinet/#/login"
              class="directory__navlink"
            >
              {{ t('directory.signIn') }}
            </a>
            <n-button
              type="primary"
              size="small"
              @click="goRegister"
            >
              {{ t('directory.signUp') }}
            </n-button>
          </n-space>
        </div>
      </div>
    </n-layout-header>
    <!-- end::Branding Navbar -->

    <!-- begin::Hero -->
    <section class="directory-hero">
      <div
        class="directory-hero__inner mx-auto max-w-1200 px-4 px-sm-6"
        :class="{ 'directory-hero__inner--single': error }"
      >
        <div class="directory-hero__main">
          <n-avatar-group
            v-if="!loading && !error && heroAvatarOptions.length"
            class="directory-hero__avatars"
            round
            :size="44"
            :max="6"
            :options="heroAvatarOptions"
            :max-style="heroAvatarMoreStyle"
            aria-hidden="true"
          >
            <template #avatar="{ option }">
              <n-avatar
                round
                :size="44"
                :src="option.src"
              >
                <template #fallback>
                  <span class="d-flex align-items-center justify-content-center w-100 h-100">
                    {{ option.initial }}
                  </span>
                </template>
              </n-avatar>
            </template>
          </n-avatar-group>

          <span class="directory-hero__eyebrow">{{ t('directory.eyebrow') }}</span>
          <h1 class="directory-hero__title">
            {{ t('directory.title') }}
          </h1>
          <p class="directory-hero__subtitle">
            {{ t('directory.subtitle') }}
          </p>

          <div
            v-if="!loading && !error"
            class="directory-hero__chips"
          >
            <n-tag
              v-for="chip in heroChips"
              :key="chip"
              size="small"
              :bordered="false"
              :color="heroChipColor"
              class="directory-hero__chip"
            >
              {{ chip }}
            </n-tag>
          </div>
        </div>

        <aside
          v-if="loading"
          class="hero-panel hero-panel--loading"
          aria-hidden="true"
        >
          <span class="hero-panel__eyebrow">{{ t('directory.shelvesTitle') }}</span>
          <div class="hero-panel__loading-lines">
            <i />
            <i />
            <i />
            <i />
          </div>
        </aside>

        <aside
          v-else-if="!error"
          class="hero-panel"
          :class="{ 'hero-panel--empty': !hasStats }"
        >
          <template v-if="hasStats">
            <div class="hero-panel__head">
              <span class="hero-panel__eyebrow">{{ t('directory.shelvesTitle') }}</span>
              <strong class="hero-panel__total">
                {{ t('directory.publicRecords', { count: formatNumber(statsTotalRecords) }) }}
              </strong>
            </div>

            <div
              class="hero-panel__bar"
              aria-hidden="true"
            >
              <span
                v-for="segment in statsSegments"
                :key="segment.category"
                :style="{ width: segment.width, backgroundColor: segment.color }"
              />
            </div>

            <ul class="hero-panel__list">
              <li
                v-for="item in topStatsCategories"
                :key="item.category"
              >
                <span
                  class="hero-panel__dot"
                  :style="{ backgroundColor: item.color }"
                  aria-hidden="true"
                />
                <n-icon
                  :component="item.icon"
                  :size="16"
                  class="hero-panel__icon"
                  aria-hidden="true"
                />
                <span class="hero-panel__label">{{ t(`categories.${item.category}`) }}</span>
                <span class="hero-panel__count">{{ formatNumber(item.count) }}</span>
              </li>
            </ul>
          </template>

          <template v-else>
            <div class="hero-panel__head">
              <span class="hero-panel__eyebrow">{{ t('directory.shelvesTitle') }}</span>
            </div>
            <p class="hero-panel__empty">
              {{ t('directory.noPublicRecords') }}
            </p>
          </template>
        </aside>
      </div>
    </section>
    <!-- end::Hero -->

    <main class="flex-grow-1 w-100">
      <!-- begin::Directory -->
      <section class="directory-content mx-auto max-w-1200 px-4 px-sm-6">
        <div class="directory-pane">
          <div class="pane-head">
            <div class="pane-head__title">
              <span
                class="pane-icon"
                :style="{ '--pane-color': logoColor }"
              >
                <n-icon
                  :component="UsersIcon"
                  :size="20"
                />
              </span>
              <h2 class="pane-head__heading">
                {{ t('directory.membersTitle') }}
              </h2>
              <n-text
                v-if="!loading && !error"
                depth="3"
                class="fz-13"
              >
                {{ t('directory.membersCount', { count: formatNumber(filteredUsers.length) }) }}
              </n-text>
            </div>

            <div
              v-if="!loading && !error && users.length > 0"
              class="pane-controls"
            >
              <n-input
                v-model:value="searchQuery"
                clearable
                size="small"
                class="pane-controls__search"
                :placeholder="t('directory.searchPlaceholder')"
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

          <!-- begin::Loading State -->
          <div
            v-if="loading"
            class="directory-grid"
            aria-hidden="true"
          >
            <n-card
              v-for="index in 6"
              :key="index"
              size="small"
              class="skeleton-card"
              :content-style="{ padding: 0 }"
            >
              <div class="skeleton-card__cover" />
              <div class="skeleton-card__body">
                <n-skeleton
                  circle
                  :width="64"
                  :height="64"
                  class="skeleton-card__avatar"
                />
                <n-skeleton
                  text
                  :width="'52%'"
                />
                <n-skeleton
                  text
                  :width="'34%'"
                />
                <div class="skeleton-card__chips">
                  <n-skeleton
                    text
                    style="width: 86px;"
                  />
                  <n-skeleton
                    text
                    style="width: 104px;"
                  />
                  <n-skeleton
                    text
                    style="width: 74px;"
                  />
                </div>
              </div>
            </n-card>
          </div>
          <!-- end::Loading State -->

          <!-- begin::Error State -->
          <n-empty
            v-else-if="error"
            :description="t('directory.error')"
            class="directory-state"
          >
            <template #extra>
              <n-button @click="loadDirectory">
                {{ t('directory.retry') }}
              </n-button>
            </template>
          </n-empty>
          <!-- end::Error State -->

          <!-- begin::Empty Directory -->
          <n-empty
            v-else-if="users.length === 0"
            :description="t('directory.empty')"
            class="directory-state"
          />
          <!-- end::Empty Directory -->

          <!-- begin::Empty Search Results -->
          <n-empty
            v-else-if="filteredUsers.length === 0"
            :description="t('directory.noMatches')"
            class="directory-state"
          />
          <!-- end::Empty Search Results -->

          <!-- begin::Member Grid -->
          <template v-else>
            <div class="directory-grid">
              <ly-member-card
                v-for="user in filteredUsers"
                :key="user.id"
                :user="user"
              />
            </div>

            <div
              v-if="users.length < total"
              class="pane-footer"
            >
              <n-text
                depth="3"
                class="fz-12"
              >
                {{ t('directory.loadedOf', { loaded: formatNumber(users.length), total: formatNumber(total) }) }}
              </n-text>
              <n-button
                secondary
                size="small"
                :loading="loadingMore"
                @click="loadMore"
              >
                {{ t('publicProfile.showMore') }}
              </n-button>
            </div>
          </template>
          <!-- end::Member Grid -->
        </div>
      </section>
      <!-- end::Directory -->

      <!-- begin::CTA -->
      <section class="directory-cta">
        <div class="mx-auto max-w-1200 px-4 px-sm-6">
          <div class="cta-card">
            <div class="cta-card__copy">
              <h2 class="cta-card__title">
                {{ t('directory.cta') }}
              </h2>
              <p class="cta-card__text">
                {{ t('directory.ctaHint') }}
              </p>
            </div>

            <div class="cta-card__side">
              <div
                class="cta-card__icons"
                aria-hidden="true"
              >
                <span
                  v-for="category in CATEGORIES"
                  :key="category"
                  class="cta-icon"
                  :style="{ '--cat-color': categoryColor(category) }"
                >
                  <n-icon
                    :component="CATEGORY_ICONS[category]"
                    :size="20"
                  />
                </span>
              </div>
              <n-button
                type="primary"
                size="large"
                @click="goRegister"
              >
                {{ t('directory.ctaButton') }}
              </n-button>
            </div>
          </div>
        </div>
      </section>
      <!-- end::CTA -->
    </main>

    <n-layout-footer class="mt-auto">
      <div class="directory-footer__inner mx-auto max-w-1200 px-4 px-sm-6 py-4">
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
  </div>
</template>

<style lang="scss" scoped>
.directory__navbar-inner,
.directory-hero__inner,
.directory-content,
.directory-cta > div,
.directory-footer__inner {
  box-sizing: border-box;
  width: 100%;
}

.directory {
  &__brand {
    --ly-brand-logo-height: 26px;
    display: inline-flex;
    align-items: center;
    border-radius: 4px;
    transition: opacity 0.2s ease;

    &:hover {
      opacity: 0.82;
    }

    &:focus-visible {
      outline: 2px solid v-bind('logoColor');
      outline-offset: 4px;
    }
  }

  &__navbar {
    transition: opacity 0.2s ease, background-color 0.2s ease;
  }

  &__actions {
    display: flex;
    align-items: center;
    gap: 8px;
    min-width: 0;
  }

  &__account {
    display: inline-flex;
    border-radius: 50%;
    opacity: 0.9;
    transition: opacity 0.2s ease;

    &:hover {
      opacity: 1;
    }

    &:focus-visible {
      outline: 2px solid v-bind('logoColor');
      outline-offset: 3px;
    }

    :deep(.n-avatar) {
      border: 1px solid color-mix(in srgb, currentColor 12%, transparent);
    }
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

.directory-hero {
  position: relative;
  overflow: hidden;
  color: #ffffff;
  background:
    radial-gradient(900px 420px at 10% -10%, rgba(32, 181, 240, 0.42), transparent 60%),
    radial-gradient(820px 420px at 92% 10%, rgba(10, 192, 192, 0.46), transparent 62%),
    linear-gradient(135deg, #0b3946 0%, #0a5261 50%, #08707a 100%);

  &::before {
    content: '';
    position: absolute;
    inset: 0;
    pointer-events: none;
    background:
      radial-gradient(circle at 18% 22%, rgba(255, 255, 255, 0.14), transparent 38%),
      linear-gradient(180deg, rgba(0, 0, 0, 0.02), rgba(0, 0, 0, 0.16));
  }

  &__inner {
    position: relative;
    z-index: 1;
    display: grid;
    grid-template-columns: minmax(0, 1.35fr) minmax(300px, 0.9fr);
    align-items: center;
    gap: 40px;
    padding-top: 40px;
    padding-bottom: 40px;

    &--single {
      grid-template-columns: minmax(0, 1fr);
    }
  }

  &__main {
    min-width: 0;
  }

  &__avatars {
    margin-bottom: 18px;

    :deep(.n-avatar) {
      border: 1px solid rgba(255, 255, 255, 0.38);
    }
  }

  &__eyebrow {
    display: block;
    font-size: 12px;
    font-weight: 600;
    letter-spacing: 0.12em;
    line-height: 1.3;
    text-transform: uppercase;
    opacity: 0.78;
  }

  &__title {
    margin: 10px 0 12px;
    color: inherit;
    font-size: 36px;
    font-weight: 600;
    letter-spacing: -0.02em;
    line-height: 1.12;
  }

  &__subtitle {
    max-width: 580px;
    margin: 0;
    color: rgba(255, 255, 255, 0.82);
    font-size: 15px;
    line-height: 1.6;
  }

  &__chips {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    margin-top: 20px;
  }

  &__chip {
    font-variant-numeric: tabular-nums;
  }
}

.hero-panel {
  box-sizing: border-box;
  min-width: 0;
  padding: 18px 20px 16px;
  border: 1px solid rgba(255, 255, 255, 0.18);
  border-radius: 16px;
  background-color: rgba(255, 255, 255, 0.11);
  box-shadow:
    0 22px 48px -26px rgba(0, 0, 0, 0.55),
    inset 0 1px 0 rgba(255, 255, 255, 0.18);
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);

  &__head {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    justify-content: space-between;
    gap: 4px 12px;
  }

  &__eyebrow {
    font-size: 12px;
    font-weight: 600;
    letter-spacing: 0.08em;
    line-height: 1.3;
    text-transform: uppercase;
    color: rgba(255, 255, 255, 0.72);
  }

  &__total {
    font-size: 13px;
    font-weight: 600;
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  }

  &__bar {
    display: flex;
    gap: 2px;
    height: 8px;
    margin: 14px 0 16px;
    overflow: hidden;
    border-radius: 999px;
    background-color: rgba(255, 255, 255, 0.12);

    span {
      display: block;
      height: 100%;
      min-width: 2px;
      border-radius: 2px;
    }
  }

  &__list {
    display: grid;
    gap: 10px;
    margin: 0;
    padding: 0;
    list-style: none;

    li {
      display: flex;
      align-items: center;
      gap: 8px;
      min-width: 0;
      font-size: 13px;
      line-height: 1.2;
    }
  }

  &__dot {
    flex: 0 0 auto;
    width: 8px;
    height: 8px;
    border-radius: 50%;
    box-shadow: 0 0 0 3px rgba(255, 255, 255, 0.08);
  }

  &__icon {
    flex: 0 0 auto;
    color: rgba(255, 255, 255, 0.86);
  }

  &__label {
    min-width: 0;
    overflow: hidden;
    color: rgba(255, 255, 255, 0.86);
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  &__count {
    margin-left: auto;
    font-weight: 600;
    font-variant-numeric: tabular-nums;
  }

  &__empty {
    margin: 10px 0 0;
    color: rgba(255, 255, 255, 0.78);
    font-size: 13px;
    line-height: 1.5;
  }

  &--loading {
    min-height: 194px;
  }

  &__loading-lines {
    display: grid;
    gap: 12px;
    margin-top: 18px;

    i {
      display: block;
      height: 12px;
      border-radius: 6px;
      background-color: rgba(255, 255, 255, 0.14);

      &:first-child {
        height: 8px;
        border-radius: 999px;
      }

      &:last-child {
        width: 72%;
      }
    }
  }
}

.directory-content {
  padding-top: 24px;
  padding-bottom: 32px;
}

.directory-pane {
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
    width: 164px;
  }
}

.directory-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 320px), 1fr));
  gap: 16px;
}

.directory-state {
  padding: 56px 0;
}

.skeleton-card {
  overflow: hidden;

  &__cover {
    height: 78px;
    background-color: color-mix(in srgb, currentColor 7%, transparent);
  }

  &__body {
    display: flex;
    flex-direction: column;
    gap: 10px;
    padding: 0 18px 18px;
  }

  &__avatar {
    margin-top: -32px;
    margin-bottom: 2px;
    border: 4px solid v-bind('themeVars.cardColor');
  }

  &__chips {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    margin-top: 4px;
  }
}

.pane-footer {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  margin-top: 16px;
  padding: 0 4px;
  text-align: center;
}

.directory-cta {
  padding-bottom: 56px;
}

.cta-card {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 24px 32px;
  padding: 28px 32px;
  border: 1px solid color-mix(in srgb, v-bind('logoColor') 24%, transparent);
  border-radius: 12px;
  background:
    radial-gradient(520px 200px at 100% 0%, color-mix(in srgb, v-bind('logoColor') 20%, transparent), transparent 70%),
    color-mix(in srgb, v-bind('logoColor') 8%, v-bind('themeVars.cardColor'));
  box-shadow: 0 18px 42px -34px color-mix(in srgb, v-bind('logoColor') 55%, transparent);

  &__copy {
    min-width: 0;
    max-width: 580px;
  }

  &__title {
    margin: 0 0 6px;
    color: inherit;
    font-size: 24px;
    font-weight: 600;
    letter-spacing: -0.01em;
    line-height: 1.2;
  }

  &__text {
    margin: 0;
    font-size: 14px;
    line-height: 1.55;
    opacity: 0.68;
  }

  &__side {
    display: flex;
    flex-direction: column;
    align-items: flex-end;
    gap: 14px;
  }

  &__icons {
    display: flex;
    flex-wrap: wrap;
    justify-content: flex-end;
    gap: 6px;
  }
}

.cta-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 34px;
  height: 34px;
  border-radius: 9px;
  color: var(--cat-color);
  background-color: color-mix(in srgb, var(--cat-color) 12%, transparent);
}

@media (max-width: 900px) {
  .directory-hero {
    &__inner {
      grid-template-columns: minmax(0, 1fr);
      gap: 24px;
      padding-top: 32px;
      padding-bottom: 32px;
    }
  }

  .hero-panel {
    max-width: 560px;
  }
}

@media (max-width: 640px) {
  .directory-hero {
    &__inner {
      gap: 20px;
      padding-top: 26px;
      padding-bottom: 26px;
    }

    &__avatars {
      margin-bottom: 14px;
    }

    &__title {
      font-size: 28px;
    }

    &__subtitle {
      font-size: 14px;
    }
  }

  .hero-panel {
    max-width: none;
    padding: 14px 16px 15px;
  }

  .directory-content {
    padding-top: 20px;
    padding-bottom: 28px;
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
      width: 142px;
    }
  }

  .directory-cta {
    padding-bottom: 40px;
  }

  .cta-card {
    padding: 22px 20px;

    &__title {
      font-size: 21px;
    }

    &__side {
      align-items: stretch;
      width: 100%;

      .n-button {
        width: 100%;
      }
    }

    &__icons {
      justify-content: flex-start;
    }
  }
}

@media (max-width: 380px) {
  .pane-controls {
    flex-wrap: wrap;

    &__search,
    &__sort {
      flex: 1 1 100%;
      width: 100%;
    }
  }
}
</style>
