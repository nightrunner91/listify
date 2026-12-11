<template>
  <div class="lf-sider">
    <div class="lf-sider__group">
      <div class="lf-nav is-on" data-screen="collection">
        <span class="lf-nav__ic"><svg viewBox="0 0 256 256"><use href="#i-home" /></svg></span><span class="lf-nav__txt">{{ t('menu.home') }}</span>
      </div>
      <div
        v-for="category in categories"
        :key="category.slug"
        class="lf-nav"
        :data-screen="category.slug === 'tvshows' ? 'shows' : undefined"
      >
        <span class="lf-nav__ic"><svg viewBox="0 0 256 256"><use :href="'#' + category.icon" /></svg></span><span class="lf-nav__txt">{{ t(category.key) }}</span><span class="lf-nav__count">{{ category.count }}</span>
      </div>
    </div>
    <div class="lf-sider__group">
      <div class="lf-nav" data-screen="lists">
        <span class="lf-nav__ic"><svg viewBox="0 0 256 256"><use href="#i-list" /></svg></span><span class="lf-nav__txt">{{ t('landing.demo.lists.pcTitle') }}</span>
      </div>
      <div class="lf-nav">
        <span class="lf-nav__ic"><svg viewBox="0 0 256 256"><use href="#i-list" /></svg></span><span class="lf-nav__txt">{{ t('landing.demo.lists.subsTitle') }}</span>
      </div>
      <div class="lf-nav">
        <span class="lf-nav__ic"><svg viewBox="0 0 256 256"><use href="#i-plus" /></svg></span><span class="lf-nav__txt">{{ t('menu.createList') }}</span>
      </div>
    </div>
    <div class="lf-sider__group">
      <div class="lf-nav">
        <span class="lf-nav__ic"><svg viewBox="0 0 256 256"><use href="#i-info" /></svg></span><span class="lf-nav__txt">{{ t('categories.about') }}</span>
      </div>
    </div>
  </div>
</template>

<script setup>
import { useI18n } from 'vue-i18n'
import { categories } from '../../data/categories.js'

/* The window's sidebar: Home, the seven categories with their counts, the custom lists, About.
   `data-screen` is what the tab player reads to light the current section's item. Labels are the
   app's own keys, so the drawn window speaks the same language as the cabinet. */
const { t } = useI18n()
</script>
