<template>
  <div class="lf-modal">
    <div class="lf-modal__head">
      <span class="lf-modal__title">{{ t('export.modalTitle') }}</span><span class="lf-x"><svg viewBox="0 0 256 256"><use href="#i-close" /></svg></span>
    </div>
    <div class="lf-modal__body">
      <div class="lf-sub">
        {{ t('export.sectionCategories') }}
      </div>
      <div class="lf-checks">
        <span v-for="category in categories" :key="category.slug" class="lf-check"><i class="lf-check__box"><svg viewBox="0 0 256 256"><use href="#i-check" /></svg></i>{{ t(category.key) }}</span>
      </div>
      <div class="lf-sub">
        {{ t('export.sectionCustomLists') }}
      </div>
      <div class="lf-checks">
        <span v-for="list in customLists" :key="list.titleKey" class="lf-check"><i class="lf-check__box"><svg viewBox="0 0 256 256"><use href="#i-check" /></svg></i>{{ t(list.titleKey) }}</span>
      </div>
      <div class="lf-sub">
        {{ t('export.sectionFormat') }}
      </div>
      <div class="lf-format">
        <span><svg viewBox="0 0 256 256"><use href="#i-json" /></svg>JSON</span><span><svg viewBox="0 0 256 256"><use href="#i-csv" /></svg>CSV</span>
      </div>
      <div class="lf-modal__note">
        {{ t('export.footerInfo') }}
      </div>
    </div>
  </div>
</template>

<script setup>
import { useI18n } from 'vue-i18n'
import { categories } from '../../data/categories.js'
import { customLists } from '../../data/demo.js'

/* The export dialog: every category and both custom lists ticked, JSON or CSV. */
const { t } = useI18n()
</script>
