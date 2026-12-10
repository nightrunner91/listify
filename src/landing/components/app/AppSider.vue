<template>
  <div class="lf-sider">
    <div class="lf-sider__group">
      <div class="lf-nav is-on" data-screen="collection">
        <span class="lf-nav__ic"><svg viewBox="0 0 256 256"><use href="#i-home" /></svg></span><span class="lf-nav__txt">Home</span>
      </div>
      <div
        v-for="category in categories"
        :key="category.slug"
        class="lf-nav"
        :data-screen="category.slug === 'tvshows' ? 'shows' : undefined"
      >
        <span class="lf-nav__ic"><svg viewBox="0 0 256 256"><use :href="'#' + category.icon" /></svg></span><span class="lf-nav__txt">{{ category.label }}</span><span class="lf-nav__count">{{ category.count }}</span>
      </div>
    </div>
    <div class="lf-sider__group">
      <div class="lf-nav" data-screen="lists">
        <span class="lf-nav__ic"><svg viewBox="0 0 256 256"><use href="#i-list" /></svg></span><span class="lf-nav__txt">My PC Setup 2025</span>
      </div>
      <div class="lf-nav">
        <span class="lf-nav__ic"><svg viewBox="0 0 256 256"><use href="#i-list" /></svg></span><span class="lf-nav__txt">My Subscriptions</span>
      </div>
      <div class="lf-nav">
        <span class="lf-nav__ic"><svg viewBox="0 0 256 256"><use href="#i-plus" /></svg></span><span class="lf-nav__txt">Create a New List</span>
      </div>
    </div>
    <div class="lf-sider__group">
      <div class="lf-nav">
        <span class="lf-nav__ic"><svg viewBox="0 0 256 256"><use href="#i-info" /></svg></span><span class="lf-nav__txt">About Listify</span>
      </div>
    </div>
  </div>
</template>

<script setup>
import { categories } from '../../data/categories.js'

/* The window's sidebar: Home, the seven categories with their counts, the custom lists, About.
   `data-screen` is what the tab player reads to light the current section's item. */
</script>
