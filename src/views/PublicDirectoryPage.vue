<script setup>
import {
  computed,
  onMounted,
  ref
} from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import moment from 'moment'
import {
  NAvatar,
  NButton,
  NCard,
  NEmpty,
  NLayoutFooter,
  NLayoutHeader,
  NSpace,
  NSpin,
  NText
} from 'naive-ui'
import LyGithub from '@/components/base/ly-github/LyGithub.vue'
import LyVersion from '@/components/base/ly-version/LyVersion.vue'
import { darkThemeOverrides } from '@/theme.config.js'
import { CATEGORIES } from '@/stores/records.store'
import { avatarUrl } from '@/utils/avatar'
import { publicGet } from '@/utils/public-api'

const { t } = useI18n()
const router = useRouter()

const logoColor = darkThemeOverrides.Categories.startColor
const users = ref([])
const total = ref(0)
const loading = ref(true)
const error = ref(null)

const goHome = () => { window.location.assign('/') }
const goRegister = () => router.push('/register')

/** @description A short, scannable line of the biggest categories per profile */
const categorySummary = (user) => {
  return CATEGORIES
    .map(category => [category, user.counts?.[category] || 0])
    .filter(([, count]) => count > 0)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([category, count]) => `${count} ${t(`categories.${category}`)}`)
    .join(' · ')
}

const activityLabel = (user) => {
  if (!user.lastActivityAt) return t('directory.noActivity')
  return t('directory.active', { time: moment(user.lastActivityAt).fromNow() })
}

const sortedUsers = computed(() => {
  return [...users.value].sort((a, b) => {
    if (Boolean(a.lastActivityAt) !== Boolean(b.lastActivityAt)) {
      return a.lastActivityAt ? -1 : 1
    }
    return new Date(b.lastActivityAt || b.createdAt) - new Date(a.lastActivityAt || a.createdAt)
  })
})

async function loadDirectory() {
  loading.value = true
  error.value = null
  try {
    const data = await publicGet('/public/users?limit=48')
    users.value = data.users || []
    total.value = data.total || 0
  } catch (err) {
    console.error('Failed to load public collections:', err)
    error.value = 'load'
    users.value = []
  } finally {
    loading.value = false
  }
}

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
      <div class="directory__bar d-flex align-items-center justify-content-between w-100 h-100 max-w-1024 px-4">
        <div
          class="d-flex fz-20 font-weight-500 no-select cursor-pointer"
          @click="goHome"
        >
          <span :style="{ color: logoColor }">Li</span>
          <n-text depth="2">
            stify
          </n-text>
        </div>
        <n-space
          :wrap-item="false"
          align="center"
          :size="16"
        >
          <router-link
            to="/login"
            class="directory__navlink"
          >
            {{ t('directory.signIn') }}
          </router-link>
          <n-button
            type="primary"
            size="small"
            @click="goRegister"
          >
            {{ t('directory.signUp') }}
          </n-button>
        </n-space>
      </div>
    </n-layout-header>
    <!-- end::Branding Navbar -->

    <main class="flex-grow-1 w-100">
      <!-- begin::Hero -->
      <section class="directory__hero px-6">
        <div class="mx-auto py-10 max-w-1024">
          <n-space
            vertical
            :size="8"
            class="max-w-720"
          >
            <n-text
              depth="3"
              class="fz-12 font-weight-600 letter-spacing-1"
            >
              {{ t('directory.eyebrow') }}
            </n-text>
            <h1 class="fz-32 font-weight-600 line-height-25">
              {{ t('directory.title') }}
            </h1>
            <n-text
              depth="3"
              class="fz-16"
            >
              {{ t('directory.subtitle') }}
            </n-text>
            <n-text
              depth="3"
              class="fz-13"
            >
              {{ t('directory.meta', { count: total }) }}
            </n-text>
          </n-space>
        </div>
      </section>
      <!-- end::Hero -->

      <!-- begin::Directory -->
      <section class="px-6 pt-6 pb-12">
        <div class="mx-auto max-w-1024">
          <n-space
            v-if="loading"
            justify="center"
            :wrap-item="false"
            class="py-16"
          >
            <n-spin size="large" />
          </n-space>

          <n-empty
            v-else-if="error"
            :description="t('directory.error')"
            class="py-16"
          >
            <template #extra>
              <n-button @click="loadDirectory">
                {{ t('directory.retry') }}
              </n-button>
            </template>
          </n-empty>

          <n-empty
            v-else-if="sortedUsers.length === 0"
            :description="t('directory.empty')"
            class="py-16"
          />

          <div
            v-else
            class="directory__grid"
          >
            <router-link
              v-for="user in sortedUsers"
              :key="user.id"
              :to="`/u/${user.handle}`"
              class="directory__card"
            >
              <n-card
                size="small"
                hoverable
                class="h-100"
              >
                <n-space
                  vertical
                  :size="10"
                >
                  <n-space
                    align="center"
                    :size="12"
                    :wrap-item="false"
                  >
                    <n-avatar
                      round
                      :size="48"
                      :src="avatarUrl(user)"
                      :style="{ backgroundColor: user.backgroundColor }"
                    />
                    <n-space
                      vertical
                      :size="2"
                      :wrap-item="false"
                    >
                      <n-text class="fz-16 font-weight-600">
                        {{ user.username || t('publicProfile.defaultUsername') }}
                      </n-text>
                      <n-text
                        depth="3"
                        class="fz-13"
                      >
                        @{{ user.handle }}
                      </n-text>
                    </n-space>
                  </n-space>
                  <n-text
                    depth="3"
                    class="fz-13"
                  >
                    {{ categorySummary(user) }}
                  </n-text>
                  <n-text
                    depth="3"
                    class="fz-12"
                  >
                    {{ activityLabel(user) }}
                  </n-text>
                </n-space>
              </n-card>
            </router-link>
          </div>
        </div>
      </section>
      <!-- end::Directory -->

      <!-- begin::CTA -->
      <section class="px-6 pb-16">
        <div class="mx-auto max-w-1024">
          <n-card class="directory__cta">
            <n-space
              vertical
              align="center"
              :size="8"
            >
              <n-text class="fz-20 font-weight-600">
                {{ t('directory.cta') }}
              </n-text>
              <n-text
                depth="3"
                class="fz-14"
              >
                {{ t('directory.ctaHint') }}
              </n-text>
              <n-button
                type="primary"
                class="mt-2"
                @click="goRegister"
              >
                {{ t('directory.ctaButton') }}
              </n-button>
            </n-space>
          </n-card>
        </div>
      </section>
      <!-- end::CTA -->
    </main>

    <n-layout-footer class="mt-auto px-4">
      <div class="mx-auto py-4 max-w-1024">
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
.directory {
  &__navbar {
    cursor: pointer;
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
  }

  &__hero {
    border-bottom: 1px solid color-mix(in srgb, currentColor 8%, transparent);
  }

  &__grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(250px, 1fr));
    gap: 12px;
  }

  &__card {
    color: inherit;
    text-decoration: none;

    :deep(.n-card) {
      transition: transform 0.2s ease;
    }

    &:hover :deep(.n-card) {
      transform: translateY(-2px);
    }

    &:focus-visible {
      outline: 2px solid v-bind('logoColor');
      outline-offset: 2px;
      border-radius: 4px;
    }
  }
}

.max-w-720 {
  max-width: 720px;
}
</style>
