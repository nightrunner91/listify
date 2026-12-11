<template>
  <section id="features" class="section" aria-labelledby="features-h">
    <div class="wrap">
      <div class="section-head">
        <h2 id="features-h">
          {{ t('landing.features.title') }}
        </h2>
        <p>{{ t('landing.features.lead') }}</p>
      </div>
      <div class="grid bento">
        <FeatureCard
          demo="search"
          :title="t('landing.features.items.search.title')"
          :text="t('landing.features.items.search.text')"
          :label="t('landing.features.items.search.label')"
        >
          <AppTopBar />
          <div class="lf-frag__body">
            <div class="lf-minirow">
              <span class="lf-minirow__idx">117</span>
              <div class="lf-minirow__main">
                <div class="lf-input is-focused">
                  <span class="lf-typed"><span v-for="search in searches" :key="search.title">{{ search.title }}</span></span><span class="lf-caret" />
                </div>
                <div class="lf-suggest lf-suggest--cycle">
                  <div
                    v-for="search in searches"
                    :key="search.title"
                    class="lf-suggest__item is-on"
                  >
                    {{ search.title }} <small>({{ search.year }})</small>
                  </div>
                </div>
                <div class="lf-row__under">
                  <StarsCell :stars="0" /><svg class="lf-heart" viewBox="0 0 256 256"><use href="#i-heart" /></svg>
                </div>
              </div>
              <div class="lf-minirow__right">
                <span class="lf-se"><span class="lf-se__l">S</span><span class="lf-se__v">0</span><span class="lf-se__l">E</span><span class="lf-se__v">0</span><span class="lf-se__plus"><svg viewBox="0 0 256 256"><use href="#i-plus" /></svg></span></span><span class="lf-status is-live"><svg viewBox="0 0 256 256"><use href="#i-tv" /></svg>{{ t('store.labels.watching_ongoing') }}</span>
              </div>
            </div>
            <RecordRow
              v-for="(show, i) in foundShows"
              :key="show.title"
              :record="show"
              :index="i + 1"
              variant="frag"
            />
          </div>
        </FeatureCard>

        <FeatureCard
          demo="status"
          :title="t('landing.features.items.status.title')"
          :text="t('landing.features.items.status.text')"
          :label="t('landing.features.items.status.label')"
        >
          <AppTopBar />
          <div class="lf-frag__body">
            <div class="lf-statusrow">
              <RecordRow
                :record="statusShows[0]"
                :index="1"
                variant="frag"
                cycle
              />
              <StatusMenu />
            </div>
            <RecordRow
              v-for="(show, i) in statusShows.slice(1)"
              :key="show.title"
              :record="show"
              :index="i + 2"
              variant="frag"
            />
          </div>
        </FeatureCard>

        <FeatureCard
          demo="episode"
          :title="t('landing.features.items.episode.title')"
          :text="t('landing.features.items.episode.text')"
          :label="t('landing.features.items.episode.label')"
        >
          <AppTopBar />
          <div class="lf-frag__body lf-frag__body--tight">
            <RecordRow
              v-for="(show, i) in cardShows"
              :key="show.title"
              :record="show"
              :index="i + 1"
              step
              variant="frag"
            />
          </div>
        </FeatureCard>

        <FeatureCard
          demo="export"
          :title="t('landing.features.items.export.title')"
          :text="t('landing.features.items.export.text')"
          :label="t('landing.features.items.export.label')"
        >
          <AppTopBar />
          <div class="lf-frag__body lf-frag__body--tight lf-frag__body--center">
            <ExportModal />
          </div>
        </FeatureCard>

        <FeatureCard
          demo="lists"
          :title="t('landing.features.items.lists.title')"
          :text="t('landing.features.items.lists.text')"
          :label="t('landing.features.items.lists.label')"
        >
          <AppTopBar />
          <div class="lf-frag__body lf-frag__body--tight">
            <div class="lf-customlist__head">
              {{ t('landing.demo.lists.pcTitle') }}<span class="lf-h1__count">19</span>
            </div>
            <div class="lf-box lf-listbox lf-customlist__box">
              <div
                v-for="(row, i) in setupRows"
                :key="row.title ?? row.titleKey"
                class="lf-crow"
              >
                <span class="lf-crow__idx">{{ i + 1 }}</span><span class="lf-crow__title">{{ row.title ?? t(row.titleKey) }}</span><span class="lf-crow__note">{{ t(row.noteKey) }}</span>
              </div>
              <div class="lf-crow lf-crow--add">
                <span class="lf-crow__idx" /><span class="lf-crow__title">{{ t('landing.demo.listSection.add') }}</span><span class="lf-listrow__add"><svg viewBox="0 0 256 256"><use href="#i-plus" /></svg></span>
              </div>
            </div>
          </div>
        </FeatureCard>

        <FeatureCard
          demo="share"
          :title="t('landing.features.items.share.title')"
          :text="t('landing.features.items.share.text')"
          :label="t('landing.features.items.share.label')"
        >
          <AppTopBar />
          <div class="lf-frag__body lf-frag__body--tight lf-frag__body--center">
            <ShareModal />
          </div>
        </FeatureCard>
      </div>
    </div>
  </section>
</template>

<script setup>
import {
  cardShows, foundShows, listRows, searches, statusShows
} from '../data/demo.js'
import { useI18n } from 'vue-i18n'
import FeatureCard from './FeatureCard.vue'
import AppTopBar from './app/AppTopBar.vue'
import ExportModal from './app/ExportModal.vue'
import RecordRow from './app/RecordRow.vue'
import ShareModal from './app/ShareModal.vue'
import StarsCell from './app/StarsCell.vue'
import StatusMenu from './app/StatusMenu.vue'

const setupRows = listRows.slice(0, 5)
const { t } = useI18n()

/* Six tiles in one bento, each a screen of the app. The tiles' grounds and edge colours are bound in
   styles/07-features.css by position, so the order here is the order of that palette. Each tile names
   the loop featureDemos.js plays on it while the pointer is on the card. */
</script>
