<script setup>
import { computed } from 'vue'
import {
  NLayout,
  NSpace,
  useThemeVars
} from 'naive-ui'
import LyLanguageSwitcher from '@/components/base/ly-language-switcher/LyLanguageSwitcher.vue'
import LyThemeSwitcher from '@/components/base/ly-theme-switcher/LyThemeSwitcher.vue'
import { authBackdrop } from '@/theme.config.js'
import { useThemeStore } from '@/stores/theme.store'

const themeStore = useThemeStore()
const themeVars = useThemeVars()

const palette = computed(() => (
  themeStore.currentTheme ? authBackdrop.dark : authBackdrop.light
))

const shellStyle = computed(() => {
  const tokens = palette.value
  return {
    '--auth-paper': tokens.paper,
    '--auth-dot': tokens.dot,
    '--auth-brand': tokens.brand,
    '--auth-teal': tokens.teal,
    '--auth-air': tokens.air,
    '--auth-warm': tokens.warm,
    '--auth-card-border': tokens.cardBorder,
    '--auth-card-shadow': tokens.cardShadow,
    '--auth-card': themeVars.value.cardColor,
    '--auth-ink': themeVars.value.textColor2,
  }
})
</script>

<template>
  <n-layout
    position="absolute"
    class="auth-shell"
    :style="shellStyle"
  >
    <div
      class="auth-shell__ground"
      aria-hidden="true"
    >
      <div class="auth-shell__halftone auth-shell__halftone--teal" />
      <div class="auth-shell__halftone auth-shell__halftone--air" />
      <div class="auth-shell__halftone auth-shell__halftone--warm" />
      <div class="auth-shell__dots" />
      <div class="auth-shell__grain" />
    </div>

    <div class="auth-shell__frame">
      <header class="auth-shell__header">
        <a
          class="auth-shell__brand"
          href="/"
        >
          <span class="auth-shell__brand-mark">Li</span><span class="auth-shell__brand-name">stify</span>
        </a>
        <n-space
          align="center"
          :size="4"
        >
          <ly-language-switcher />
          <ly-theme-switcher />
        </n-space>
      </header>

      <div class="auth-shell__body">
        <slot />
      </div>
    </div>
  </n-layout>
</template>

<style lang="scss" scoped>
.auth-shell {
  background: var(--auth-paper);

  :deep(.n-layout-scroll-container) {
    background: transparent;
  }
}

.auth-shell__ground {
  position: absolute;
  inset: 0;
  overflow: hidden;
  background: var(--auth-paper);
  pointer-events: none;
}

.auth-shell__halftone {
  position: absolute;
  aspect-ratio: 1;
  border-radius: 50%;
  -webkit-mask-image: radial-gradient(circle at 1.5px 1.5px, black 1.45px, transparent 1.6px);
  mask-image: radial-gradient(circle at 1.5px 1.5px, black 1.45px, transparent 1.6px);
  -webkit-mask-size: 6px 6px;
  mask-size: 6px 6px;
  will-change: transform;
}

.auth-shell__halftone--teal {
  top: -30%;
  left: -14%;
  width: clamp(480px, 76vw, 980px);
  background: radial-gradient(
    circle at 45% 45%,
    color-mix(in oklab, var(--auth-teal) 70%, transparent) 0%,
    color-mix(in oklab, var(--auth-teal) 36%, transparent) 36%,
    transparent 70%
  );
  opacity: 0.86;
  animation: auth-drift-teal 24s ease-in-out infinite alternate;
}

.auth-shell__halftone--air {
  right: -16%;
  bottom: -34%;
  width: clamp(440px, 68vw, 880px);
  background: radial-gradient(
    circle at 55% 55%,
    color-mix(in oklab, var(--auth-air) 62%, transparent) 0%,
    color-mix(in oklab, var(--auth-air) 28%, transparent) 38%,
    transparent 70%
  );
  opacity: 0.8;
  animation: auth-drift-air 28s ease-in-out infinite alternate;
}

.auth-shell__halftone--warm {
  top: 18%;
  right: -10%;
  width: clamp(260px, 42vw, 520px);
  background: radial-gradient(
    circle at 50% 50%,
    color-mix(in oklab, var(--auth-warm) 52%, transparent) 0%,
    transparent 68%
  );
  opacity: 0.44;
  animation: auth-drift-warm 22s ease-in-out infinite alternate;
}

.auth-shell__dots {
  position: absolute;
  inset: 0;
  color: var(--auth-dot);
  background-image: radial-gradient(circle at 50% 50%, currentColor 1px, transparent 1.35px);
  background-size: 6px 6px;
  opacity: 0.58;
  -webkit-mask-image: radial-gradient(ellipse 78% 74% at 50% 50%, transparent 0%, black 100%);
  mask-image: radial-gradient(ellipse 78% 74% at 50% 50%, transparent 0%, black 100%);
}

.auth-shell__grain {
  position: absolute;
  inset: -10%;
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='180' height='180'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.85' numOctaves='2' stitchTiles='stitch'/%3E%3CfeColorMatrix type='saturate' values='0'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E");
  background-size: 180px 180px;
  opacity: 0.22;
  mix-blend-mode: soft-light;
}

.auth-shell__frame {
  position: relative;
  z-index: 1;
  display: flex;
  min-height: 100%;
  flex-direction: column;
  padding: 20px 28px 32px;
  box-sizing: border-box;
}

.auth-shell__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
}

.auth-shell__brand {
  display: inline-flex;
  align-items: baseline;
  border-radius: 4px;
  color: var(--auth-ink);
  font-size: 22px;
  font-weight: 500;
  line-height: 1;
  letter-spacing: -0.02em;
  text-decoration: none;

  &:hover .auth-shell__brand-mark {
    opacity: 0.82;
  }

  &:focus-visible {
    outline: 2px solid var(--auth-brand);
    outline-offset: 4px;
  }
}

.auth-shell__brand-mark {
  color: var(--auth-brand);
  transition: opacity 0.2s ease;
}

.auth-shell__body {
  display: flex;
  flex: 1;
  align-items: center;
  justify-content: center;
  padding: 36px 0 40px;
}

.auth-shell :deep(.auth-card) {
  width: 100%;
  max-width: 580px;
  border-color: var(--auth-card-border);
  background-color: var(--auth-card);
  background-color: color-mix(in srgb, var(--auth-card) 90%, transparent);
  box-shadow: var(--auth-card-shadow);
  backdrop-filter: blur(14px) saturate(1.08);
  animation: auth-card-in 520ms cubic-bezier(0.2, 0.75, 0.25, 1) both;
}

.auth-shell :deep(.auth-card .n-card__content) {
  padding: 52px 52px 44px;
}

@keyframes auth-card-in {
  from {
    opacity: 0;
    transform: translateY(12px);
  }

  to {
    opacity: 1;
    transform: translateY(0);
  }
}

@keyframes auth-drift-teal {
  from {
    transform: translate3d(0, 0, 0) scale(1);
  }

  to {
    transform: translate3d(3%, 4%, 0) scale(1.03);
  }
}

@keyframes auth-drift-air {
  from {
    transform: translate3d(0, 0, 0) scale(1.02);
  }

  to {
    transform: translate3d(-4%, -3%, 0) scale(1);
  }
}

@keyframes auth-drift-warm {
  from {
    transform: translate3d(0, 0, 0);
  }

  to {
    transform: translate3d(-6%, 8%, 0);
  }
}

@media (max-width: 639px) {
  .auth-shell__frame {
    padding: 16px 16px 24px;
  }

  .auth-shell__body {
    padding: 28px 0 24px;
  }

  .auth-shell :deep(.auth-card .n-card__content) {
    padding: 36px 24px 30px;
  }

  .auth-shell__halftone--warm {
    top: 6%;
    right: -24%;
  }
}

@media (prefers-reduced-motion: reduce) {
  .auth-shell :deep(.auth-card),
  .auth-shell__halftone {
    animation: none;
  }
}
</style>
