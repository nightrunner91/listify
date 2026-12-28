<script setup>
import {
  onMounted,
  ref,
} from 'vue'
import { useI18n } from 'vue-i18n'
import {
  NAlert,
  NButton,
  NIcon,
  NSpin,
  NText,
  useDialog,
  useMessage,
} from 'naive-ui'
import {
  PhCheck,
  PhRobot,
} from 'phosphor-vue'
import { api } from '@/api/client'

const {
  t, locale
} = useI18n()
const dialog = useDialog()
const message = useMessage()

const grants = ref([])
const loading = ref(true)
const loadError = ref(false)

const CLIENT_ICONS = [
  {
    pattern: /opencode/i,
    icon: '/assets/icons/opencode-icon.svg',
  },
  {
    pattern: /claude|anthropic/i,
    icon: '/assets/icons/claude.svg',
  },
  {
    pattern: /gemini/i,
    icon: '/assets/icons/google-gemini-icon.svg',
  },
  {
    pattern: /cursor/i,
    icon: '/assets/icons/cursor.svg',
  },
  {
    pattern: /visual studio code|vs ?code|vscode|github copilot|copilot/i,
    icon: '/assets/icons/visual-studio-code.svg',
  },
  {
    pattern: /codex|chatgpt|openai/i,
    icon: '/assets/icons/openai-icon.svg',
  },
]

function clientIcon(grant) {
  const haystack = `${grant.clientName || ''} ${grant.clientId || ''}`
  return CLIENT_ICONS.find(entry => entry.pattern.test(haystack))?.icon || null
}

function scopesList(scopes) {
  if (Array.isArray(scopes)) return scopes
  return String(scopes || '').split(/\s+/).filter(Boolean)
}

function scopeLabel(scope) {
  const key = `agent.scopes.${scope}`
  return t(key) !== key ? t(key) : scope
}

function formatDate(value) {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  try {
    return new Intl.DateTimeFormat(locale.value, {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(date)
  } catch {
    return date.toLocaleString()
  }
}

async function loadGrants() {
  loading.value = true
  loadError.value = false
  try {
    const data = await api.get('/oauth/grants')
    grants.value = Array.isArray(data) ? data : []
  } catch {
    loadError.value = true
  } finally {
    loading.value = false
  }
}

async function revokeGrant(grant) {
  try {
    await api.delete(`/oauth/grants/${grant.id}`)
    grants.value = grants.value.filter(item => item.id !== grant.id)
    message.success(t('agent.revoked'))
  } catch (error) {
    message.error(error?.message || t('agent.revokeError'))
  }
}

function askRevoke(grant) {
  dialog.warning({
    title: t('agent.revokeConfirmTitle'),
    content: t('agent.revokeConfirmContent', { name: grant.clientName }),
    positiveText: t('agent.revoke'),
    negativeText: t('common.cancel'),
    onPositiveClick: () => revokeGrant(grant),
  })
}

onMounted(loadGrants)
</script>

<template>
  <section class="agent-clients">
    <h4 class="agent-clients__heading">
      {{ t('agent.clientsTitle') }}
    </h4>

    <n-spin
      v-if="loading"
      size="small"
    />
    <n-alert
      v-else-if="loadError"
      type="error"
    >
      {{ t('agent.loadError') }}
    </n-alert>
    <n-text
      v-else-if="!grants.length"
      depth="3"
    >
      {{ t('agent.clientsEmpty') }}
    </n-text>
    <div
      v-else
      class="agent-clients__list"
    >
      <article
        v-for="grant in grants"
        :key="grant.id"
        class="agent-clients__item"
      >
        <div class="agent-clients__header">
          <div class="agent-clients__identity">
            <div
              class="agent-clients__logo"
              :class="{ 'agent-clients__logo--fallback': !clientIcon(grant) }"
            >
              <img
                v-if="clientIcon(grant)"
                :src="clientIcon(grant)"
                alt=""
                width="24"
                height="24"
              >
              <n-icon
                v-else
                :component="PhRobot"
                :size="22"
              />
            </div>

            <div class="agent-clients__title">
              <n-text
                strong
                class="agent-clients__name"
              >
                {{ grant.clientName }}
              </n-text>
              <div class="agent-clients__meta">
                <span>
                  {{ t('agent.clientConnected', { date: formatDate(grant.createdAt) }) }}
                </span>
                <span v-if="grant.lastUsedAt">
                  {{ t('agent.clientLastUsed', { date: formatDate(grant.lastUsedAt) }) }}
                </span>
              </div>
            </div>
          </div>

          <n-button
            secondary
            type="error"
            size="small"
            @click="askRevoke(grant)"
          >
            {{ t('agent.revoke') }}
          </n-button>
        </div>

        <div class="agent-clients__permissions">
          <header class="agent-clients__permissions-header">
            <n-text
              depth="3"
              class="fz-12 font-weight-600 letter-spacing-1"
            >
              {{ t('agent.permissionsTitle') }}
            </n-text>
          </header>
          <ul class="agent-clients__scopes">
            <li
              v-for="scope in scopesList(grant.scopes)"
              :key="scope"
              class="agent-clients__scope"
            >
              <n-icon
                :component="PhCheck"
                :size="16"
                class="agent-clients__check"
              />
              <n-text>{{ scopeLabel(scope) }}</n-text>
            </li>
          </ul>
        </div>
      </article>
    </div>
  </section>
</template>

<style scoped lang="scss">
.agent-clients {
  display: flex;
  flex-direction: column;
  gap: 12px;

  &__heading {
    margin: 0;
    font-size: 1rem;
    font-weight: 600;
  }

  &__list {
    display: flex;
    flex-direction: column;
    gap: 12px;
  }

  &__item {
    display: flex;
    flex-direction: column;
    gap: 14px;
    padding: 16px;
    border: 1px solid rgba(128, 128, 128, 0.25);
    border-radius: 10px;
  }

  &__header {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    gap: 16px;
  }

  &__identity {
    display: flex;
    align-items: center;
    gap: 12px;
    min-width: 0;
  }

  &__logo {
    display: grid;
    place-items: center;
    flex: none;
    width: 40px;
    height: 40px;
    overflow: hidden;
    border: 1px solid rgba(128, 128, 128, 0.25);
    border-radius: 8px;
    background: rgba(255, 255, 255, 0.92);

    &--fallback {
      color: var(--n-text-color-3);
      background: rgba(128, 128, 128, 0.12);
    }

    img {
      display: block;
      width: 24px;
      height: 24px;
      object-fit: contain;
    }
  }

  &__title {
    display: flex;
    flex-direction: column;
    gap: 2px;
    min-width: 0;
  }

  &__name {
    overflow-wrap: anywhere;
  }

  &__meta {
    display: flex;
    flex-wrap: wrap;
    gap: 2px 12px;
    font-size: 12px;
    line-height: 1.4;
    color: var(--n-text-color-3);
  }

  &__permissions {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }

  &__permissions-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    min-height: 22px;
    text-transform: uppercase;
  }

  &__scopes {
    display: flex;
    flex-direction: column;
    gap: 6px;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  &__scope {
    display: flex;
    align-items: flex-start;
    gap: 8px;
    line-height: 1.4;
  }

  &__check {
    flex: none;
    margin-top: 2px;
    color: var(--n-success-color, #18a058);
  }
}

@media (max-width: 560px) {
  .agent-clients__header {
    flex-direction: column;
  }
}
</style>
