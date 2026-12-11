<template>
  <div id="panel-lists" class="lf-page" aria-hidden="true">
    <div class="lf-pagehead">
      <div class="lf-h1 lf-h1--sm">
        {{ t('landing.demo.lists.pcTitle') }} <span class="lf-h1__count">19</span>
      </div>
      <span class="lf-ghost"><svg viewBox="0 0 256 256"><use href="#i-share" /></svg>{{ t('landing.demo.listSection.share') }}</span>
    </div>
    <div class="lf-search">
      <svg viewBox="0 0 256 256"><use href="#i-search" /></svg>{{ t('landing.demo.listSection.search') }}
    </div>
    <div class="lf-box lf-listbox">
      <div
        v-for="(row, i) in listRows"
        :key="row.title ?? row.titleKey"
        class="lf-crow"
        :class="{ 'lf-crow--add': row.add }"
      >
        <span class="lf-crow__idx">{{ i + 1 }}</span><span class="lf-crow__title">{{ row.title ?? t(row.titleKey) }}</span><span v-if="row.noteKey" class="lf-crow__note">{{ t(row.noteKey) }}</span><span v-if="row.add" class="lf-listrow__add"><svg viewBox="0 0 256 256"><use href="#i-plus" /></svg></span>
      </div>
    </div>
  </div>
</template>

<script setup>
import { useI18n } from 'vue-i18n'
import { listRows } from '../../data/demo.js'

/* The custom list screen: the setup list, its notes, and the add row at the foot. */
const { t } = useI18n()
</script>
