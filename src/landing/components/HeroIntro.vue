<template>
  <section class="hero hero--intro" data-enter aria-labelledby="hero-h">
    <div class="wrap">
      <div class="hero-text hero-text--stage">
        <div class="hero-copy hero-copy--stage">
          <p class="eyebrow">
            <span class="cat-strip" aria-hidden="true"><i v-for="category in heroCategories" :key="category.slug" :style="{ '--c': category.colour }" /></span>
          </p>
          <h1 id="hero-h">
            {{ t('landing.hero.title') }}
          </h1>
          <p class="hero__lead hero__lead--cats">
            <span class="sr-only">{{ t('landing.hero.leadSr') }}</span>
            <span
              v-for="category in heroCategories"
              :key="category.slug"
              class="cat-pill"
              :style="{ '--c': category.colour }"
              aria-hidden="true"
            ><span class="cat-pill__label">{{ t(category.key) }}</span></span><span class="hero__lead-tail" aria-hidden="true">{{ t('landing.hero.leadTail') }}</span>
          </p>
          <div class="btn-row">
            <a class="btn btn--primary" href="/cabinet/#/register">{{ t('landing.hero.primary') }}</a>
            <a class="link" href="#showcase">{{ t('landing.hero.secondary') }}</a>
          </div>
        </div>
      </div>
    </div>
    <a class="hero__scroll" href="#showcase" :aria-label="t('landing.hero.scroll')">
      <svg
        viewBox="0 0 256 256"
        width="28"
        height="28"
        aria-hidden="true"
      ><use href="#i-arrow-down" /></svg>
    </a>
  </section>
</template>

<script setup>
import { useI18n } from 'vue-i18n'
import { heroCategories } from '../data/categories.js';

/* The opening screen: the words alone. The eyebrow's seven dots and the category pills come from
   the one category list; js/categoryTint.js cycles through them on its own and reads --c off each
   pill, so the wash, the pill's tint and the lit dot always agree. The labels are the app's own
   category keys, translated once. */
const { t } = useI18n()
</script>
