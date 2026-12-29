<script setup>
import {
  computed,
  onBeforeUnmount,
  ref,
} from 'vue'
import { useI18n } from 'vue-i18n'
import {
  NAlert,
  NButton,
  NCode,
  NIcon,
  NTabs,
  NTabPane,
  NText,
  useMessage,
} from 'naive-ui'
import hljs from 'highlight.js/lib/core'
import bashLanguage from 'highlight.js/lib/languages/bash'
import iniLanguage from 'highlight.js/lib/languages/ini'
import jsonLanguage from 'highlight.js/lib/languages/json'
import PhCheck from 'phosphor-vue/dist/esm/components/PhCheck.vue.js'
import PhCopy from 'phosphor-vue/dist/esm/components/PhCopy.vue.js'
import PhStarFour from 'phosphor-vue/dist/esm/components/PhStarFour.vue.js'
import { getMcpUrl } from '@/features/agent/mcpUrl'

hljs.registerLanguage('bash', bashLanguage)
hljs.registerLanguage('ini', iniLanguage)
hljs.registerLanguage('json', jsonLanguage)

const { t } = useI18n()
const message = useMessage()

const mcpUrl = computed(() => getMcpUrl())
const activeTab = ref('claude')
const copiedKey = ref('')
let copiedTimer = null

function jsonConfig(value) {
  return JSON.stringify(value, null, 2)
}

function keyFor(agentId, optionId) {
  return `${agentId}:${optionId}`
}

function promptFor(agentName) {
  return t('agent.prompt', {
    agent: agentName,
    url: mcpUrl.value,
  })
}

const agents = computed(() => {
  const url = mcpUrl.value
  const claudeConfig = jsonConfig({
    mcpServers: {
      listify: {
        type: 'http',
        url,
      },
    },
  })
  const cursorConfig = jsonConfig({ mcpServers: { listify: { url } } })
  const vscodeConfig = jsonConfig({
    mcpServers: {
      listify: {
        type: 'http',
        url,
        tools: ['*'],
      },
    },
  })
  const codexConfig = `[mcp_servers.listify]\nurl = "${url}"`
  const opencodeConfig = jsonConfig({
    $schema: 'https://opencode.ai/config.json',
    mcp: {
      servers: {
        listify: {
          type: 'remote',
          url,
        },
      },
    },
  })
  const geminiConfig = jsonConfig({
    mcpServers: {
      listify: {
        url,
        type: 'http',
        oauth: { enabled: true },
      },
    },
  })
  return [
    {
      id: 'claude',
      label: t('agent.tabs.claude'),
      note: t('agent.notes.claude'),
      options: [
        {
          id: 'cli',
          label: t('agent.options.cli'),
          code: `claude mcp add --transport http listify ${url}`,
          language: 'bash',
        },
        {
          id: 'config',
          label: t('agent.options.config', { file: '.mcp.json' }),
          code: claudeConfig,
          language: 'json',
        },
        {
          id: 'prompt',
          label: t('agent.options.prompt'),
          code: promptFor('Claude Code'),
        },
      ],
    },
    {
      id: 'codex',
      label: t('agent.tabs.codex'),
      note: t('agent.notes.codex'),
      options: [
        {
          id: 'cli',
          label: t('agent.options.cli'),
          code: `codex mcp add listify --url ${url}\ncodex mcp login listify`,
          language: 'bash',
        },
        {
          id: 'config',
          label: t('agent.options.config', { file: '~/.codex/config.toml' }),
          code: codexConfig,
          language: 'ini',
        },
        {
          id: 'prompt',
          label: t('agent.options.prompt'),
          code: promptFor('Codex'),
        },
      ],
    },
    {
      id: 'chatgpt',
      label: t('agent.tabs.chatgpt'),
      note: t('agent.notes.chatgpt'),
      options: [
        {
          id: 'ui',
          label: t('agent.options.ui'),
          steps: [
            t('agent.steps.chatgpt.step1'),
            t('agent.steps.chatgpt.step2'),
            t('agent.steps.chatgpt.step3'),
            t('agent.steps.chatgpt.step4'),
            t('agent.steps.chatgpt.step5'),
          ],
        },
        {
          id: 'endpoint',
          label: t('agent.options.serverUrl'),
          code: url,
        },
      ],
    },
    {
      id: 'gemini',
      label: t('agent.tabs.gemini'),
      note: t('agent.notes.gemini'),
      options: [
        {
          id: 'cli',
          label: t('agent.options.cli'),
          code: `gemini mcp add --transport http --scope user listify ${url}`,
          language: 'bash',
        },
        {
          id: 'config',
          label: t('agent.options.config', { file: '~/.gemini/settings.json' }),
          code: geminiConfig,
          language: 'json',
        },
        {
          id: 'prompt',
          label: t('agent.options.prompt'),
          code: promptFor('Gemini CLI'),
        },
      ],
    },
    {
      id: 'opencode',
      label: t('agent.tabs.opencode'),
      note: t('agent.notes.opencode'),
      options: [
        {
          id: 'cli',
          label: t('agent.options.cli'),
          code: `opencode mcp add listify --url ${url}\nopencode mcp auth listify`,
          language: 'bash',
        },
        {
          id: 'config',
          label: t('agent.options.config', { file: 'opencode.json' }),
          code: opencodeConfig,
          language: 'json',
        },
        {
          id: 'prompt',
          label: t('agent.options.prompt'),
          code: promptFor('OpenCode'),
        },
      ],
    },
    {
      id: 'cursor',
      label: t('agent.tabs.cursor'),
      note: t('agent.notes.cursor'),
      options: [
        {
          id: 'config',
          label: t('agent.options.config', { file: '.cursor/mcp.json' }),
          code: cursorConfig,
          language: 'json',
        },
        {
          id: 'prompt',
          label: t('agent.options.prompt'),
          code: promptFor('Cursor'),
        },
      ],
    },
    {
      id: 'vscode',
      label: t('agent.tabs.vscode'),
      note: t('agent.notes.vscode'),
      options: [
        {
          id: 'ui',
          label: t('agent.options.ui'),
          steps: [
            t('agent.steps.vscode.step1'),
            t('agent.steps.vscode.step2'),
            t('agent.steps.vscode.step3'),
            t('agent.steps.vscode.step4'),
          ],
        },
        {
          id: 'config',
          label: t('agent.options.config', { file: '.mcp.json' }),
          code: vscodeConfig,
          language: 'json',
        },
        {
          id: 'prompt',
          label: t('agent.options.prompt'),
          code: promptFor('VS Code'),
        },
      ],
    },
    {
      id: 'other',
      label: t('agent.tabs.other'),
      note: t('agent.notes.other'),
      options: [
        {
          id: 'endpoint',
          label: t('agent.options.endpoint'),
          code: url,
        },
        {
          id: 'config',
          label: t('agent.options.genericConfig'),
          code: claudeConfig,
          language: 'json',
        },
        {
          id: 'prompt',
          label: t('agent.options.prompt'),
          code: t('agent.promptOther', { url }),
        },
      ],
    },
  ]
})

function legacyCopy(value) {
  try {
    const textarea = document.createElement('textarea')
    textarea.value = value
    textarea.setAttribute('readonly', '')
    textarea.style.position = 'fixed'
    textarea.style.top = '-1000px'
    textarea.style.opacity = '0'
    document.body.appendChild(textarea)
    textarea.focus()
    textarea.select()
    textarea.setSelectionRange(0, value.length)
    const ok = document.execCommand('copy')
    document.body.removeChild(textarea)
    return ok
  } catch {
    return false
  }
}

async function copyText(value, key) {
  let ok = false

  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(value)
      ok = true
    }
  } catch {
    ok = false
  }

  if (!ok) ok = legacyCopy(value)

  if (ok) {
    copiedKey.value = key
    message.success(t('agent.copied'))
    if (copiedTimer) clearTimeout(copiedTimer)
    copiedTimer = setTimeout(() => {
      if (copiedKey.value === key) copiedKey.value = ''
    }, 2000)
  } else {
    message.error(t('agent.copyError'))
  }
}

onBeforeUnmount(() => {
  if (copiedTimer) clearTimeout(copiedTimer)
})
</script>

<template>
  <section class="agent-connect">
    <n-text
      depth="3"
      class="agent-connect__subtitle"
    >
      {{ t('agent.description') }}
    </n-text>

    <n-tabs
      v-model:value="activeTab"
      type="line"
    >
      <n-tab-pane
        v-for="agent in agents"
        :key="agent.id"
        :name="agent.id"
        :tab="agent.label"
      >
        <div class="agent-connect__pane">
          <div
            v-for="(option, index) in agent.options"
            :key="option.id"
            class="agent-connect__option"
          >
            <header class="agent-connect__option-header">
              <n-text
                depth="3"
                class="fz-12 font-weight-600 letter-spacing-1"
              >
                {{ t('agent.optionLabel', { n: index + 1, label: option.label }) }}
              </n-text>
              <n-text
                v-if="option.id === 'prompt'"
                depth="3"
                class="agent-connect__option-ai"
                aria-hidden="true"
              >
                <n-icon :size="14">
                  <ph-star-four weight="fill" />
                </n-icon>
              </n-text>
            </header>

            <ol
              v-if="option.steps"
              class="agent-connect__steps"
            >
              <li
                v-for="(step, stepIndex) in option.steps"
                :key="stepIndex"
              >
                {{ step }}
              </li>
            </ol>

            <div
              v-else
              class="agent-connect__code-box"
            >
              <n-code
                class="agent-connect__code"
                :code="option.code"
                :language="option.language"
                :hljs="hljs"
                word-wrap
              />
              <n-button
                class="agent-connect__copy"
                size="small"
                secondary
                @click="copyText(option.code, keyFor(agent.id, option.id))"
              >
                <template #icon>
                  <n-icon :component="copiedKey === keyFor(agent.id, option.id) ? PhCheck : PhCopy" />
                </template>
                {{ copiedKey === keyFor(agent.id, option.id) ? t('agent.copied') : t('agent.copy') }}
              </n-button>
            </div>
          </div>

          <n-alert
            v-if="agent.note"
            type="info"
            :bordered="false"
            class="agent-connect__note"
          >
            {{ agent.note }}
          </n-alert>
        </div>
      </n-tab-pane>
    </n-tabs>
  </section>
</template>

<style scoped lang="scss">
.agent-connect {
  display: flex;
  flex-direction: column;
  gap: 16px;

  &__subtitle {
    line-height: 1.6;
  }

  &__pane {
    display: flex;
    flex-direction: column;
    gap: 20px;
    padding-top: 4px;
  }

  &__option {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }

  &__option-header {
    display: flex;
    align-items: center;
    justify-content: flex-start;
    gap: 8px;
    min-height: 22px;
    text-transform: uppercase;
  }

  &__option-ai {
    display: inline-flex;
    flex: none;
    align-items: center;
    transform: translateY(-2px);
  }

  &__code-box {
    position: relative;
    display: flex;
    align-items: flex-start;
    gap: 8px;
    padding: 8px;
    overflow: hidden;
    border: 1px solid rgba(128, 128, 128, 0.18);
    border-radius: 8px;
    background: rgba(128, 128, 128, 0.04);
  }

  &__code {
    flex: 1;
    min-width: 0;
    padding: 6px;
    overflow-x: auto;
    font-size: 13px;
    line-height: 1.55;
  }

  &__copy {
    flex: none;
  }

  &__steps {
    display: flex;
    flex-direction: column;
    gap: 6px;
    margin: 0;
    padding: 12px 16px 12px 32px;
    border: 1px solid rgba(128, 128, 128, 0.22);
    border-radius: 8px;
    background: rgba(128, 128, 128, 0.06);
    line-height: 1.5;
  }

  &__note {
    margin: 0;
  }
}
</style>
