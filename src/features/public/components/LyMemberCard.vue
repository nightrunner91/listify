<script setup>
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import {
  NAvatar,
  NCard,
  NDivider,
  NIcon,
  useThemeVars
} from 'naive-ui'
import ClockIcon from 'phosphor-vue/dist/esm/components/PhClock.vue.js'
import { formatRelativeTime } from '@/utils/relative-time'
import {
  CATEGORIES,
  CATEGORY_ICONS
} from '@/stores/records.store'
import { useThemeStore } from '@/stores/theme.store'
import {
  avatarInitials,
  avatarUrl,
} from '@/utils/avatar'
import { getContrastTextColor } from '@/utils/color'
import { darkThemeOverrides } from '@/theme.config.js'

const props = defineProps({
  user: {
    type: Object,
    required: true,
  },
})

const {
  t, locale 
} = useI18n()
const themeStore = useThemeStore()
const themeVars = useThemeVars()

const memberColor = computed(() => props.user.backgroundColor || darkThemeOverrides.Categories.startColor)
const memberTextColor = computed(() => getContrastTextColor(memberColor.value))
const avatarSrc = computed(() => avatarUrl(props.user))
const avatarFallback = computed(() => avatarInitials(props.user))
const displayName = computed(() => props.user.username || t('publicProfile.defaultUsername'))

const totalChipStyle = computed(() => (
  memberTextColor.value === '#000000'
    ? {
      color: '#000000',
      backgroundColor: 'rgba(0, 0, 0, 0.1)' 
    }
    : {
      color: '#ffffff',
      backgroundColor: 'rgba(255, 255, 255, 0.18)' 
    }
))

const formatNumber = (value) => new Intl.NumberFormat(locale.value).format(Number(value) || 0)
const recordsLabel = computed(() => t('publicProfile.records', { count: formatNumber(props.user.totalRecords) }))

const orderedCategories = computed(() => CATEGORIES
  .map(category => ({
    category,
    count: props.user.counts?.[category] || 0,
    icon: CATEGORY_ICONS[category],
    color: themeStore.categoryColor(category),
  }))
  .filter(item => item.count > 0)
  .sort((a, b) => b.count - a.count))

const visibleCategories = computed(() => orderedCategories.value.slice(0, 3))
const hiddenCategories = computed(() => orderedCategories.value.slice(3))
const hiddenCategoriesTitle = computed(() => hiddenCategories.value
  .map(item => `${t(`categories.${item.category}`)}: ${formatNumber(item.count)}`)
  .join(' · '))

const activityLabel = computed(() => {
  if (!props.user.lastActivityAt) return t('directory.noActivity')
  return t('directory.active', { time: formatRelativeTime(props.user.lastActivityAt, locale.value) })
})
</script>

<template>
  <a
    :href="`/u/${user.handle}`"
    class="member-card"
    :style="{ '--member-color': memberColor }"
  >
    <n-card
      size="small"
      class="member-card__surface h-100"
      :content-style="{ padding: 0 }"
    >
      <div
        class="member-card__cover"
        aria-hidden="true"
      >
        <span
          v-if="user.totalRecords > 0"
          class="member-card__total"
          :style="totalChipStyle"
        >
          {{ recordsLabel }}
        </span>
      </div>

      <div class="member-card__body">
        <div class="member-card__avatar-wrap">
          <n-avatar
            round
            :size="64"
            :src="avatarSrc"
            :style="{ backgroundColor: user.backgroundColor || undefined }"
            :img-props="{ alt: '' }"
            class="member-card__avatar"
          >
            <template #fallback>
              <span class="d-flex align-items-center justify-content-center w-100 h-100">
                {{ avatarFallback }}
              </span>
            </template>
          </n-avatar>
        </div>

        <div class="member-card__head">
          <div class="member-card__identity">
            <span class="member-card__name">{{ displayName }}</span>
            <span class="member-card__handle">@{{ user.handle }}</span>
          </div>
        </div>

        <div
          v-if="orderedCategories.length"
          class="member-card__cats"
        >
          <span
            v-for="item in visibleCategories"
            :key="item.category"
            class="member-card__cat"
            :style="{ '--cat-color': item.color }"
          >
            <n-icon
              :component="item.icon"
              :size="15"
              aria-hidden="true"
            />
            <span class="member-card__cat-label">{{ t(`categories.${item.category}`) }}</span>
            <span class="member-card__cat-count">{{ formatNumber(item.count) }}</span>
          </span>
          <span
            v-if="hiddenCategories.length"
            class="member-card__more"
            :title="hiddenCategoriesTitle"
            :aria-label="hiddenCategoriesTitle"
          >
            +{{ hiddenCategories.length }}
          </span>
        </div>
        <p
          v-else
          class="member-card__empty"
        >
          {{ t('directory.noRecords') }}
        </p>

        <div class="member-card__footer">
          <n-divider />
          <span class="member-card__activity">
            <n-icon
              :component="ClockIcon"
              :size="14"
              aria-hidden="true"
            />
            {{ activityLabel }}
          </span>
        </div>
      </div>
    </n-card>
  </a>
</template>

<style lang="scss" scoped>
.member-card {
  display: block;
  height: 100%;
  color: inherit;
  text-decoration: none;

  :deep(.n-card) {
    overflow: hidden;
    transition: border-color 0.2s ease;
  }

  &:hover :deep(.n-card) {
    border-color: var(--n-color-target);
  }

  &:focus-visible {
    outline: 2px solid v-bind('themeVars.primaryColor');
    outline-offset: 3px;
    border-radius: 8px;
  }

  &__surface {
    display: flex;
    flex-direction: column;
  }

  &__cover {
    position: relative;
    display: flex;
    align-items: flex-start;
    justify-content: flex-end;
    height: 78px;
    padding: 12px 14px;
    background-color: var(--member-color);
    background-image:
      radial-gradient(circle at 14% 12%, rgba(255, 255, 255, 0.24), transparent 48%),
      linear-gradient(135deg, rgba(255, 255, 255, 0.08), rgba(0, 0, 0, 0.12));
  }

  &__total {
    display: inline-flex;
    align-items: center;
    padding: 3px 9px;
    border-radius: 999px;
    font-size: 12px;
    font-weight: 600;
    line-height: 1.3;
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  }

  &__body {
    display: flex;
    flex: 1;
    flex-direction: column;
    padding: 0 18px 16px;
  }

  &__avatar-wrap {
    width: 64px;
    height: 64px;
    margin-top: -34px;
    margin-bottom: 12px;
  }

  &__avatar {
    box-shadow:
      0 0 0 4px v-bind('themeVars.cardColor'),
      0 8px 18px rgba(0, 0, 0, 0.14);
  }

  &__head {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 12px;
  }

  &__identity {
    display: flex;
    flex-direction: column;
    gap: 2px;
    min-width: 0;
  }

  &__name {
    font-size: 16px;
    font-weight: 600;
    line-height: 1.3;
    overflow-wrap: anywhere;
  }

  &__handle {
    font-size: 13px;
    line-height: 1.35;
    opacity: 0.62;
    overflow-wrap: anywhere;
  }

  &__cats {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px;
    min-height: 28px;
    margin-top: 14px;
  }

  &__cat {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    max-width: 100%;
    padding: 4px 8px 4px 6px;
    border-radius: 6px;
    background-color: color-mix(in srgb, var(--cat-color) 12%, transparent);
    font-size: 12px;
    line-height: 1.25;

    .n-icon {
      flex: 0 0 auto;
      color: var(--cat-color);
    }
  }

  &__cat-label {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    opacity: 0.78;
  }

  &__cat-count {
    font-weight: 600;
    font-variant-numeric: tabular-nums;
  }

  &__more {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-width: 24px;
    height: 24px;
    padding: 0 6px;
    border-radius: 6px;
    background-color: color-mix(in srgb, currentColor 8%, transparent);
    font-size: 12px;
    font-weight: 600;
    font-variant-numeric: tabular-nums;
    opacity: 0.7;
  }

  &__empty {
    margin: 14px 0 0;
    font-size: 13px;
    line-height: 1.4;
    opacity: 0.56;
  }

  &__footer {
    margin-top: auto;

    :deep(.n-divider) {
      margin: 16px 0 12px;
    }
  }

  &__activity {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    font-size: 12px;
    line-height: 1.4;
    opacity: 0.64;

    .n-icon {
      flex: 0 0 auto;
    }
  }
}
</style>
