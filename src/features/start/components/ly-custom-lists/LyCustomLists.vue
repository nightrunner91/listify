<script setup>
import { useRecordsStore } from '@/stores/records.store'
import { formatRelativeTime as formatTimeAgo } from '@/utils/relative-time'
import {
  NButton,
  NCard,
  NEmpty,
  NIcon,
  NList,
  NListItem,
  NSpace,
  NText,
  NThing,
  NTooltip
} from 'naive-ui'
import PhPlus from 'phosphor-vue/dist/esm/components/PhPlus.vue.js'
import PhQuestion from 'phosphor-vue/dist/esm/components/PhQuestion.vue.js'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'

const {
  t, locale
} = useI18n()

const router = useRouter()
const recordsStore = useRecordsStore()

const customLists = computed(() => recordsStore.customLists)

/**
 * @function handleCreateList
 * @async
 * @description Triggers the creation of a new custom list and navigates to its page
 */
async function handleCreateList() {
  try {
    const listId = await recordsStore.createCustomList()
    router.push({
      name: 'CustomList',
      params: { id: listId } 
    })
  } catch (error) {
    console.error('Failed to create custom list:', error)
  }
}

/**
 * @function handleListClick
 * @description Navigates to a specific custom list page
 * @param {string} listId
 */
function handleListClick(listId) {
  router.push({
    name: 'CustomList',
    params: { id: listId } 
  })
}

/**
 * @function formatRelativeTime
 * @description Returns a relative time string (e.g. "2 hours ago")
 * @param {string} dateString
 * @returns {string}
 */
function formatRelativeTime(dateString) {
  return formatTimeAgo(dateString, locale.value)
}
</script>

<template>
  <n-space
    vertical
    :size="10"
  >
    <n-space
      justify="space-between"
      align="center"
    >
      <n-space
        align="center"
        :wrap-item="false"
        :size="8"
      >
        <n-text
          depth="3"
          class="fz-12 font-weight-600 letter-spacing-1 m-0"
        >
          {{ t('customLists.title') }}
        </n-text>
        <n-tooltip trigger="hover" placement="right">
          <template #trigger>
            <n-icon class="cursor-help">
              <ph-question />
            </n-icon>
          </template>
          {{ t('customLists.tooltip') }}
        </n-tooltip>
      </n-space>
      <n-button
        v-if="customLists.length > 0"
        tertiary
        circle
        class="fz-18"
        :aria-label="t('customLists.createList')"
        @click="handleCreateList"
      >
        <template #icon>
          <n-icon>
            <ph-plus weight="bold" />
          </n-icon>
        </template>
      </n-button>
    </n-space>

    <n-card
      :bordered="true"
      content-class="p-0"
    >
      <!-- begin::Empty State -->
      <n-empty 
        v-if="customLists.length === 0" 
        :description="t('customLists.emptyDescription')"
        class="py-6"
      >
        <template #extra>
          <n-button
            primary
            @click="handleCreateList"
          >
            {{ t('customLists.createList') }}
          </n-button>
        </template>
      </n-empty>
      <!-- end::Empty State -->

      <!-- begin::Lists Content -->
      <n-list
        v-else
        clickable
        hoverable
        class=""
      >
        <n-list-item
          v-for="list in customLists"
          :key="list.id"
          class="no-select px-6"
          @click="handleListClick(list.id)"
        >
          <n-thing :title="list.name">
            <template #description>
              <n-space
                :size="8"
                align="center"
                class="fz-14"
              >
                <n-text depth="3">
                  {{ list.records?.length || 0 }} {{ t('customLists.items') }}
                </n-text>
                <n-text
                  v-if="list.updatedAt || list.createdAt"
                  depth="3"
                >
                  &bull;
                </n-text>
                <n-text
                  v-if="list.updatedAt || list.createdAt"
                  depth="3"
                >
                  {{ t('customLists.updated', {
                    time: formatRelativeTime(list.updatedAt || list.createdAt)
                  }) }}
                </n-text>
              </n-space>
            </template>
          </n-thing>
        </n-list-item>
      </n-list>
      <!-- end::Lists Content -->
    </n-card>
  </n-space>
</template>

<style scoped>
/* Keep internal NaiveUI overrides if they can't be utility-first */
.n-list {
  .n-list-item {
    &:not(:first-child):not(:last-child) {
      border-radius: 0 !important;
    }

    &:first-child {
      border-bottom-left-radius: 0 !important;
      border-bottom-right-radius: 0 !important;
    }

    &:last-child {
      border-top-left-radius: 0 !important;
      border-top-right-radius: 0 !important;
    }

    &:hover {
      border-color: var(--n-color-target);
    }
  }
}
</style>
