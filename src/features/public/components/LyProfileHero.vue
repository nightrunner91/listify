<script setup>
import { computed } from 'vue'
import {
  NAvatar,
  NTag
} from 'naive-ui'
import CoverIcon from 'phosphor-vue/dist/esm/components/PhPalette.vue.js'
import EditIcon from 'phosphor-vue/dist/esm/components/PhPencilSimple.vue.js'
import { useI18n } from 'vue-i18n'
import {
  avatarInitials as buildAvatarInitials,
  avatarUrl as buildAvatarUrl,
} from '@/utils/avatar'
import { getContrastTextColor } from '@/utils/color'
import { darkThemeOverrides } from '@/theme.config.js'

const props = defineProps({
  user: {
    type: Object,
    default: null,
  },
  chips: {
    type: Array,
    default: () => [],
  },
  nameTag: {
    type: String,
    default: 'h1',
  },
  editable: {
    type: Boolean,
    default: false,
  },
})

const emit = defineEmits(['edit-cover', 'edit-avatar', 'edit-name'])

const {
  t, locale
} = useI18n()

const userColor = computed(() => props.user?.backgroundColor || darkThemeOverrides.Categories.startColor)
const avatarUrl = computed(() => buildAvatarUrl(props.user))
const avatarFallback = computed(() => buildAvatarInitials(props.user))
const headerTextColor = computed(() => getContrastTextColor(userColor.value))
const statChipColor = computed(() => ({
  color: headerTextColor.value === '#000000' ? 'rgba(0, 0, 0, 0.1)' : 'rgba(255, 255, 255, 0.18)',
  textColor: headerTextColor.value
}))
const displayName = computed(() => props.user?.username || t('publicProfile.defaultUsername'))

/** @description Month and year the profile was created, in the current locale */
const memberSince = computed(() => {
  const createdAt = props.user?.createdAt
  if (!createdAt) return ''
  return new Intl.DateTimeFormat(locale.value, {
    month: 'long',
    year: 'numeric'
  }).format(new Date(createdAt))
})
</script>

<template>
  <section
    class="profile-hero"
    :class="{ 'profile-hero--editable': editable }"
    :style="{ backgroundColor: userColor, color: headerTextColor }"
  >
    <button
      v-if="editable"
      type="button"
      class="profile-hero__cover-edit"
      :aria-label="t('settings.profile.editCover')"
      :title="t('settings.profile.editCover')"
      @click="emit('edit-cover')"
    >
      <span
        class="profile-hero__cover-icon"
        aria-hidden="true"
      >
        <cover-icon :size="18" />
      </span>
    </button>
    <div class="profile-hero__inner mx-auto max-w-1200 px-4 px-sm-6">
      <button
        v-if="editable"
        type="button"
        class="profile-hero__avatar-edit"
        :aria-label="t('settings.profile.editAvatar')"
        :title="t('settings.profile.editAvatar')"
        @click="emit('edit-avatar')"
      >
        <n-avatar
          round
          :size="88"
          :src="avatarUrl"
          :img-props="{ alt: displayName }"
          class="profile-hero__avatar"
        >
          <template #fallback>
            <span class="d-flex align-items-center justify-content-center w-100 h-100">
              {{ avatarFallback }}
            </span>
          </template>
        </n-avatar>
        <span
          class="profile-hero__avatar-icon"
          aria-hidden="true"
        >
          <edit-icon
            :size="22"
            weight="bold"
          />
        </span>
      </button>
      <n-avatar
        v-else
        round
        :size="88"
        :src="avatarUrl"
        :img-props="{ alt: displayName }"
        class="profile-hero__avatar"
      >
        <template #fallback>
          <span class="d-flex align-items-center justify-content-center w-100 h-100">
            {{ avatarFallback }}
          </span>
        </template>
      </n-avatar>
      <div class="profile-hero__body">
        <div class="profile-hero__identity">
          <button
            v-if="editable"
            type="button"
            class="profile-hero__name profile-hero__name-edit"
            :aria-label="t('settings.profile.editName')"
            :title="t('settings.profile.editName')"
            @click="emit('edit-name')"
          >
            <span class="profile-hero__name-text">{{ displayName }}</span>
            <span
              class="profile-hero__name-icon"
              aria-hidden="true"
            >
              <edit-icon
                :size="18"
                weight="bold"
              />
            </span>
          </button>
          <component
            :is="nameTag"
            v-else
            class="profile-hero__name"
          >
            {{ displayName }}
          </component>
          <div
            v-if="user?.handle || memberSince"
            class="profile-hero__meta"
          >
            <span v-if="user?.handle">@{{ user.handle }}</span>
            <span
              v-if="user?.handle && memberSince"
              class="profile-hero__meta-dot"
              aria-hidden="true"
            />
            <span v-if="memberSince">{{ t('publicProfile.memberSince', { date: memberSince }) }}</span>
          </div>
        </div>
        <div
          v-if="chips.length"
          class="profile-hero__stats"
        >
          <n-tag
            v-for="chip in chips"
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
</template>

<style lang="scss" scoped>
.profile-hero {
  position: relative;
  overflow: hidden;
  container-type: inline-size;

  &::before {
    content: '';
    position: absolute;
    inset: 0;
    pointer-events: none;
    background:
      radial-gradient(circle at 14% 18%, rgba(255, 255, 255, 0.18), transparent 46%),
      linear-gradient(135deg, rgba(255, 255, 255, 0.06), rgba(0, 0, 0, 0.08));
  }

  &__cover-edit {
    position: absolute;
    inset: 0;
    z-index: 1;
    display: flex;
    align-items: flex-start;
    justify-content: flex-end;
    padding: 12px;
    border: 0;
    background: transparent;
    color: #fff;
    cursor: pointer;
    transition: background-color 0.2s ease;

    &:hover,
    &:focus-visible {
      background-color: rgba(0, 0, 0, 0.14);

      .profile-hero__cover-icon {
        opacity: 1;
        transform: none;
      }
    }

    &:focus-visible {
      outline: 2px solid currentColor;
      outline-offset: -3px;
    }
  }

  &__cover-icon {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 32px;
    height: 32px;
    border-radius: 50%;
    background-color: rgba(0, 0, 0, 0.36);
    color: #fff;
    opacity: 0;
    transform: scale(0.92);
    transition:
      opacity 0.2s ease,
      transform 0.2s ease;
  }

  &__inner {
    position: relative;
    z-index: 2;
    box-sizing: border-box;
    display: flex;
    align-items: center;
    gap: 24px;
    width: 100%;
    padding-top: 36px;
    padding-bottom: 36px;
  }

  &--editable {
    .profile-hero__inner {
      pointer-events: none;
    }
  }

  &__avatar {
    flex: 0 0 auto;
    background-color: rgba(255, 255, 255, 0.92);
    box-shadow:
      0 0 0 4px color-mix(in srgb, currentColor 24%, transparent),
      0 12px 28px rgba(0, 0, 0, 0.18);
  }

  &__avatar-edit {
    position: relative;
    flex: 0 0 auto;
    display: inline-flex;
    padding: 0;
    border: 0;
    border-radius: 50%;
    background: transparent;
    color: #fff;
    cursor: pointer;
    pointer-events: auto;

    &::after {
      content: '';
      position: absolute;
      inset: 0;
      border-radius: 50%;
      background-color: rgba(0, 0, 0, 0.3);
      opacity: 0;
      transition: opacity 0.2s ease;
      pointer-events: none;
    }

    &:hover,
    &:focus-visible {
      &::after {
        opacity: 1;
      }

      .profile-hero__avatar-icon {
        opacity: 1;
      }
    }

    &:focus-visible {
      outline: 2px solid currentColor;
      outline-offset: 5px;
    }
  }

  &__avatar-icon {
    position: absolute;
    inset: 0;
    z-index: 1;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    opacity: 0;
    transition: opacity 0.2s ease;
    pointer-events: none;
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

  &__name-edit {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    max-width: 100%;
    margin: -4px -8px;
    padding: 4px 8px;
    border: 0;
    border-radius: 8px;
    background: transparent;
    font: inherit;
    font-size: 30px;
    font-weight: 600;
    line-height: 1.15;
    letter-spacing: -0.01em;
    text-align: left;
    cursor: pointer;
    pointer-events: auto;
    transition: background-color 0.2s ease;

    &:hover,
    &:focus-visible {
      background-color: rgba(0, 0, 0, 0.14);

      .profile-hero__name-text {
        filter: brightness(0.82);
      }

      .profile-hero__name-icon {
        opacity: 1;
        transform: none;
      }
    }

    &:focus-visible {
      outline: 2px solid currentColor;
      outline-offset: 2px;
    }
  }

  &__name-text {
    overflow-wrap: anywhere;
    transition: filter 0.2s ease;
  }

  &__name-icon {
    display: inline-flex;
    flex: 0 0 auto;
    opacity: 0;
    transform: translateX(-2px);
    transition:
      opacity 0.2s ease,
      transform 0.2s ease;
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

@media (hover: none) {
  .profile-hero--editable {
    .profile-hero__cover-icon,
    .profile-hero__avatar-icon,
    .profile-hero__name-icon {
      opacity: 0.85;
      transform: none;
    }
  }
}

@container (max-width: 560px) {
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

    &__name,
    &__name-edit {
      font-size: 24px;
    }

    &__name-edit {
      justify-content: center;
      text-align: center;
    }

    &__meta,
    &__stats {
      justify-content: center;
    }
  }
}
</style>
