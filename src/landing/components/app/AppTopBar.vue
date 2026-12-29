<template>
  <div :class="flag ? 'lf-top' : 'lf-frag__head'">
    <ly-brand-logo
      class="lf-logo"
      alt=""
    />
    <span class="lf-top__sp" />
    <span class="lf-top__ic"><svg viewBox="0 0 256 256"><use href="#i-sun" /></svg></span>
    <span v-if="flag" class="lf-flag" aria-hidden="true"><svg viewBox="0 0 60 40"><rect width="60" height="40" fill="#012169" /><path d="M0 0 60 40M60 0 0 40" stroke="#fff" stroke-width="8" /><path d="M0 0 60 40M60 0 0 40" stroke="#c8102e" stroke-width="4" /><path d="M30 0v40M0 20h60" stroke="#fff" stroke-width="13" /><path d="M30 0v40M0 20h60" stroke="#c8102e" stroke-width="7" /></svg></span>
    <span class="lf-avatar">🙂</span>
  </div>
</template>

<script setup>
/* The app's top bar. The full window carries the flag between the sun icon and the avatar; the
   smaller fragments (the tiles in the bento) leave it out, which is the only difference. */
import LyBrandLogo from '@/components/base/ly-logo/LyBrandLogo.vue'

defineProps({
  flag: {
    type: Boolean,
    default: false 
  } 
})
</script>
