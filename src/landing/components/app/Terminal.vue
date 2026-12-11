<template>
  <div class="ui lf-term" role="img" :aria-label="t('landing.source.terminalAria')">
    <div class="lf-term__bar">
      <span class="ui-dots" aria-hidden="true"><i /><i /><i /></span>
      <span>listify — zsh</span>
    </div>
    <div class="lf-term__body">
      <p v-for="(line, i) in terminalLines" :key="i" :class="line.kind === 'out' ? 'ok' : line.kind === 'dim' ? 'dim' : null">
        <span v-if="line.kind === 'note'" class="cm">{{ line.textKey ? t(line.textKey) : line.text }}</span><template v-else-if="line.kind === 'cmd'">
          <span class="pr">$</span> {{ line.text }}
        </template><template v-else>
          {{ line.text }}
        </template>
      </p>
    </div>
  </div>
</template>

<script setup>
import { useI18n } from 'vue-i18n'
import { terminalLines } from '../../data/demo.js'

/* The source section's terminal. js/terminalTyping.js types the same lines once the stage comes into
   view, so each <p> stays the shape it was drawn in: a comment span, a prompt span and its command,
   or one line of output. The comment is the one line that speaks the page's language; commands and
   their output stay as they would appear in a real shell. */
const { t } = useI18n()
</script>
