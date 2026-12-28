<template>
  <section id="mcp" class="section mcp" aria-labelledby="mcp-h">
    <div class="wrap">
      <div class="mcp-first">
        <div class="section-head section-head--split mcp__head">
          <div>
            <h2 id="mcp-h">
              {{ t('landing.mcp.title') }} <span class="muted">{{ t('landing.mcp.titleMuted') }}</span>
            </h2>
            <p>{{ t('landing.mcp.lead') }}</p>
          </div>
          <div class="mcp__actions">
            <a class="btn btn--primary" href="/cabinet/#/register">{{ t('landing.mcp.primary') }}</a>
          </div>
        </div>

        <div class="stage mcp-stage">
          <McpFlow />
        </div>
      </div>

      <div class="mcp-ask">
        <div class="mcp-ask__stage">
          <div class="mcp-ask__intro">
            <h3 id="mcp-ask-title">
              {{ t('landing.mcp.ask.title') }}
            </h3>
            <p>
              {{ t('landing.mcp.ask.lead') }}
            </p>
          </div>
          <ul
            class="mcp-float"
            role="list"
            aria-labelledby="mcp-ask-title"
          >
            <li
              v-for="prompt in promptExamples"
              :key="prompt.id"
              class="mcp-prompt"
              :style="{ '--c': prompt.colour }"
            >
              <span class="mcp-prompt__avatar" aria-hidden="true">
                <svg viewBox="0 0 256 256"><use :href="'#' + prompt.icon" /></svg>
              </span>
              <div class="mcp-prompt__bubble">
                <div class="mcp-prompt__meta">
                  <span class="mcp-prompt__cat">{{ t(prompt.categoryKey) }}</span>
                  <span
                    class="mcp-prompt__mode"
                    :class="`mcp-prompt__mode--${prompt.mode}`"
                  >
                    <i aria-hidden="true" />{{ modeLabel(prompt.mode) }}
                  </span>
                </div>
                <p class="mcp-prompt__text">
                  {{ t(`landing.mcp.ask.items.${prompt.id}`) }}
                </p>
              </div>
            </li>
          </ul>
        </div>
      </div>
    </div>
  </section>
</template>

<script setup>
import { useI18n } from 'vue-i18n'
import McpFlow from './McpFlow.vue'
import { promptExamples } from '../data/prompts.js'

/* The public MCP server sits on its own full-bleed night band: on the first screen the services
   merge into Listify and leave through one endpoint to the agents (McpFlow draws the wires and
   their pulses), and below them the example prompts float as messages a person would type to a
   connected agent. The cards are laid out freely around the intro instead of on a grid, balanced
   by size and split so neighbouring hues do not repeat, and only answer the pointer with a small
   lift and their category's light. */
const { t } = useI18n()

const modeLabel = mode => t(mode === 'write'
  ? 'landing.mcp.gatewayWrite'
  : 'landing.mcp.gatewayRead')
</script>
