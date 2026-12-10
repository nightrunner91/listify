<template>
  <section class="hero hero--intro" data-enter aria-labelledby="hero-h">
    <div class="wrap">
      <div class="hero-text hero-text--stage">
        <div class="hero-copy hero-copy--stage">
          <p class="eyebrow">
            <span class="cat-strip" aria-hidden="true"><i v-for="category in heroCategories" :key="category.slug" :style="{ '--c': category.colour }" /></span>
          </p>
          <h1 id="hero-h">
            A personal media tracker for collectors.
          </h1>
          <p class="hero__lead hero__lead--cats">
            <span class="sr-only">Games, films, TV shows, anime, manga, books and music in one private list.</span>
            <span
              v-for="category in heroCategories"
              :key="category.slug"
              class="cat-pill"
              :style="{ '--c': category.colour }"
              aria-hidden="true"
            >{{ category.heroLabel ?? category.label }}</span><span class="hero__lead-tail" aria-hidden="true">in one private list.</span>
          </p>
          <div class="btn-row">
            <a class="btn btn--primary" href="/cabinet/#/register">Create an account</a>
            <a class="link" href="#features">See what it tracks</a>
          </div>
        </div>
      </div>
    </div>
    <a class="hero__scroll" href="#showcase" aria-label="Scroll down to the app preview">
      <svg
        viewBox="0 0 24 24"
        width="28"
        height="28"
        fill="none"
        stroke="currentColor"
        stroke-width="1.6"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
      ><path d="M12 3v16M5 12l7 7 7-7" /></svg>
    </a>
  </section>
</template>

<script setup>
import { heroCategories } from '../data/categories.js';

/* The opening screen: the words alone. The eyebrow's seven dots and the category pills come from
   the one category list; js/categoryTint.js reads --c off each pill, so the wash, the pill border
   and the lit dot always agree. */
</script>
