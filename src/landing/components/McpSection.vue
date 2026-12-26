<template>
  <section id="mcp" class="section mcp" aria-labelledby="mcp-h">
    <div class="wrap">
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
        <McpFlow :paused="paused" />
      </div>
    </div>
  </section>
</template>

<script setup>
import { useI18n } from 'vue-i18n'
import McpFlow from './McpFlow.vue'

/* The public MCP server: how the services on the left become one Listify collection and leave
   through one endpoint to the agents on the right. McpFlow draws the wires and their pulses. */
const { t } = useI18n()
</script>
