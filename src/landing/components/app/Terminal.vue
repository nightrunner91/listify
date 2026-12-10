<template>
  <div class="ui lf-term" role="img" aria-label="A terminal running the Listify quick start: clone the repository, copy the environment file, start Docker Compose">
    <div class="lf-term__bar">
      <span class="ui-dots" aria-hidden="true"><i /><i /><i /></span>
      <span>listify — zsh</span>
    </div>
    <div class="lf-term__body">
      <p v-for="(line, i) in terminalLines" :key="i" :class="line.kind === 'out' ? 'ok' : line.kind === 'dim' ? 'dim' : null">
        <span v-if="line.kind === 'note'" class="cm">{{ line.text }}</span><template v-else-if="line.kind === 'cmd'">
          <span class="pr">$</span> {{ line.text }}
        </template><template v-else>
          {{ line.text }}
        </template>
      </p>
    </div>
  </div>
</template>

<script setup>
import { terminalLines } from '../../data/demo.js'

/* The source section's terminal. js/terminalTyping.js types the same lines once the stage comes into
   view, so each <p> stays the shape it was drawn in: a comment span, a prompt span and its command,
   or one line of output. */
</script>
