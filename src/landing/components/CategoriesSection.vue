<template>
  <section id="categories" class="section" aria-labelledby="categories-h">
    <div class="wrap">
      <div class="section-head">
        <h2 id="categories-h">
          Every kind of media in one collection.
        </h2>
        <p>Games, films, TV shows, anime, manga, books and music, each rated and tracked.</p>
      </div>
      <ol class="cat-index">
        <li v-for="(category, i) in categories" :key="category.slug">
          <div class="cat-row" :style="{ '--c': category.colour }">
            <span class="cat-row__no" aria-hidden="true">{{ String(i + 1).padStart(2, '0') }}</span>
            <span class="cat-row__ic" aria-hidden="true"><svg viewBox="0 0 256 256"><use :href="'#' + category.icon" /></svg></span>
            <span class="cat-row__name">{{ category.label }}</span>
            <span class="cat-row__ex">{{ category.example }}<small v-if="category.note">{{ category.note }}</small></span>
          </div>
        </li>
        <li class="cat-index__more">
          <a class="cat-row cat-row--custom" href="#features">
            <span class="cat-row__no" aria-hidden="true" />
            <span class="cat-row__ic" aria-hidden="true"><svg viewBox="0 0 256 256"><use href="#i-plus" /></svg></span>
            <span class="cat-row__name">A list for anything else</span>
            <span class="cat-row__go">See custom lists<svg class="cat-row__chev" viewBox="0 0 256 256" aria-hidden="true"><use href="#i-chev" /></svg></span>
          </a>
        </li>
      </ol>
    </div>
  </section>
</template>

<script setup>
import { categories } from '../data/categories.js'

/* The seven shelves as a catalogue index: the app's own icon in the category's hue, the name set
   large, one real title as evidence, a hairline between. The rows share what the heading leaves of
   the screen, and the last strip hands the rest off to custom lists. The rules and the typography
   are in styles/12-categories.css. */
</script>
