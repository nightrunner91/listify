<template>
  <div class="lf-modal">
    <div class="lf-modal__head">
      <span class="lf-modal__title">Export Collection</span><span class="lf-x"><svg viewBox="0 0 256 256"><use href="#i-close" /></svg></span>
    </div>
    <div class="lf-modal__body">
      <div class="lf-sub">
        Categories
      </div>
      <div class="lf-checks">
        <span v-for="category in categories" :key="category.slug" class="lf-check"><i class="lf-check__box"><svg viewBox="0 0 256 256"><use href="#i-check" /></svg></i>{{ category.label }}</span>
      </div>
      <div class="lf-sub">
        Custom lists
      </div>
      <div class="lf-checks">
        <span v-for="list in customLists" :key="list.title" class="lf-check"><i class="lf-check__box"><svg viewBox="0 0 256 256"><use href="#i-check" /></svg></i>{{ list.title }}</span>
      </div>
      <div class="lf-sub">
        Format
      </div>
      <div class="lf-format">
        <span><svg viewBox="0 0 256 256"><use href="#i-json" /></svg>JSON</span><span><svg viewBox="0 0 256 256"><use href="#i-csv" /></svg>CSV</span>
      </div>
      <div class="lf-modal__note">
        Export your collection for backup, migration, or portability. Your data is safely stored on the server, but a local copy never hurts.
      </div>
    </div>
  </div>
</template>

<script setup>
import { categories } from '../../data/categories.js'
import { customLists } from '../../data/demo.js'

/* The export dialog: every category and both custom lists ticked, JSON or CSV. */
</script>
