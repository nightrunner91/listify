<template>
  <div id="panel-shows" class="lf-page" aria-hidden="true">
    <div class="lf-pagehead">
      <div class="lf-h1">
        {{ t('categories.tvshows') }} <span class="lf-h1__count">{{ countOf('tvshows') }}</span>
      </div>
      <span class="lf-ghost"><svg viewBox="0 0 256 256"><use href="#i-funnel" /></svg>{{ t('landing.demo.shows.status') }}</span>
    </div>
    <div class="lf-search">
      <svg viewBox="0 0 256 256"><use href="#i-search" /></svg>{{ t('landing.demo.shows.search') }}
    </div>
    <div class="lf-rows">
      <RecordRow
        v-for="(show, i) in shows"
        :key="show.title"
        :record="show"
        :index="i + 1"
      />
    </div>
  </div>
</template>

<script setup>
import { useI18n } from 'vue-i18n'
import RecordRow from './RecordRow.vue'
import { shows } from '../../data/demo.js'
import { countOf } from '../../data/categories.js'

/* The collection screen: the TV Shows list, twelve rows and their statuses. */
const { t } = useI18n()
</script>
