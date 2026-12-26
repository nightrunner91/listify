<template>
  <div :id="id" class="lf-page lf-page--profile" aria-hidden="true">
    <header class="lf-profile__hero" :style="{ '--u': profile.colour }">
      <img
        class="lf-profile__avatar"
        :src="profile.avatar"
        alt=""
        width="64"
        height="64"
      >
      <div class="lf-profile__id">
        <div class="lf-profile__name">
          {{ profile.username }}
        </div>
        <div class="lf-profile__meta">
          <span>@{{ profile.handle }}</span>
          <span class="lf-profile__dot" aria-hidden="true" />
          <span>{{ t('publicProfile.memberSince', { date: t('landing.demo.profile.joined') }) }}</span>
        </div>
      </div>
      <div class="lf-profile__chips">
        <span v-for="stat in stats" :key="stat.key" class="lf-profile__chip">
          {{ t(stat.key, { count: stat.count }) }}
        </span>
      </div>
    </header>

    <div class="lf-profile__bar">
      <div class="lf-profile__tabs">
        <span
          v-for="category in categoryTabs"
          :key="category.slug"
          class="lf-profile__tab"
          :class="{ 'is-on': pane === 'games' && category.slug === profile.activeSlug }"
          :style="{ '--c': category.colour }"
        >
          <svg viewBox="0 0 256 256" aria-hidden="true"><use :href="'#' + category.icon" /></svg>
          {{ t(category.key) }}
        </span>
        <span
          v-for="tab in extraProfileTabs"
          :key="tab.key"
          class="lf-profile__tab"
          :class="{ 'is-on': pane === tab.key }"
        >
          <svg viewBox="0 0 256 256" aria-hidden="true"><use :href="'#' + tab.icon" /></svg>
          {{ t(tab.labelKey) }}
        </span>
      </div>
    </div>

    <div v-if="pane === 'activity'" class="lf-profile__body lf-profile__body--activity">
      <div class="lf-profile__head">
        <span class="lf-profile__paneicon" :style="{ '--c': 'var(--lf-teal)' }">
          <svg viewBox="0 0 256 256" aria-hidden="true"><use href="#i-history" /></svg>
        </span>
        <div class="lf-profile__heading">
          <span class="lf-profile__title">{{ t('publicProfile.activityTitle') }}</span>
        </div>
      </div>

      <ol class="lf-feed">
        <li
          v-for="event in profileFeed"
          :key="event.id"
          class="lf-feed__item"
          :style="{ '--c': event.colour }"
        >
          <span class="lf-feed__mark" aria-hidden="true">
            <span class="lf-feed__dot" />
          </span>
          <div class="lf-feed__main">
            <i18n-t
              :keypath="`timeline.actions.${event.action}`"
              tag="p"
              class="lf-feed__text"
            >
              <template #entity>
                <b>{{ event.entityKey ? t(event.entityKey) : event.entity }}</b>
              </template>
              <template #season>{{ event.season ?? '' }}</template>
              <template #episode>{{ event.episode ?? '' }}</template>
              <template #category>{{ event.categoryKey ? t(event.categoryKey) : '' }}</template>
              <template #status>{{ event.statusKey ? t(event.statusKey) : '' }}</template>
              <template #count>{{ event.count ?? '' }}</template>
            </i18n-t>
            <StarsCell
              v-if="event.stars"
              class="lf-feed__stars"
              :stars="event.stars"
            />
            <span v-else-if="event.action === 'record_liked'" class="lf-feed__like" aria-hidden="true">
              <svg viewBox="0 0 256 256"><use href="#i-heart" /></svg>
            </span>
            <time class="lf-feed__time">{{ t(event.timeKey) }}</time>
          </div>
        </li>
      </ol>
    </div>

    <div v-else class="lf-profile__body">
      <div class="lf-profile__head">
        <span class="lf-profile__paneicon" :style="{ '--c': activeCategory.colour }">
          <svg viewBox="0 0 256 256" aria-hidden="true"><use :href="'#' + activeCategory.icon" /></svg>
        </span>
        <div class="lf-profile__heading">
          <span class="lf-profile__title">{{ t(activeCategory.key) }}</span>
          <span class="lf-profile__count">{{ t('publicProfile.records', { count: profile.activeCount }) }}</span>
        </div>
        <div class="lf-profile__controls">
          <span class="lf-profile__search">
            <svg viewBox="0 0 256 256" aria-hidden="true"><use href="#i-search" /></svg>
            {{ t('search.placeholder', { name: t(activeCategory.key) }) }}
          </span>
          <span class="lf-profile__sort">
            {{ t('store.sorting.status') }}
            <svg viewBox="0 0 256 256" aria-hidden="true"><use href="#i-chev-down" /></svg>
          </span>
        </div>
      </div>

      <div class="lf-profile__rows">
        <div
          v-for="(row, index) in profileRows"
          :key="row.title"
          class="lf-prow"
        >
          <span class="lf-prow__idx">{{ index + 1 }}</span>
          <div class="lf-prow__title">
            {{ row.title }}
          </div>
          <div class="lf-prow__attrs">
            <StarsCell :stars="row.stars" />
            <svg
              class="lf-prow__heart"
              :class="{ 'is-on': row.heart }"
              viewBox="0 0 256 256"
              aria-hidden="true"
            ><use href="#i-heart" /></svg>
            <span class="lf-prow__status">
              <svg viewBox="0 0 256 256" aria-hidden="true"><use :href="'#' + profileStatuses[row.status].icon" /></svg>
              {{ t(profileStatuses[row.status].labelKey) }}
            </span>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { useI18n } from 'vue-i18n'
import StarsCell from './StarsCell.vue'
import { categories } from '../../data/categories.js'
import {
  extraProfileTabs,
  profile,
  profileActivity,
  profileRows,
  profileStatuses,
} from '../../data/demo.js'

/* The public profile example: the cabinet's /u/mira_afterhours page at the landing's app scale. A hero
   band, the category tabs a visitor sees, then either the Games shelf with its scores and statuses
   or the profile's activity feed. Both are fixed demos like the other screens, so none of the
   controls need to do anything. */
defineProps({
  id: {
    type: String,
    default: 'panel-profile',
  },
  pane: {
    type: String,
    default: 'games',
  },
})

const { t } = useI18n()

const profileFeed = profileActivity.map(event => {
  const category = event.category
    ? categories.find(item => item.slug === event.category)
    : null
  return {
    ...event,
    colour: category?.colour ?? 'var(--lf-muted)',
  }
})

const categoryTabs = profile.categorySlugs
  .map(slug => categories.find(category => category.slug === slug))
  .filter(Boolean)

const activeCategory = categoryTabs.find(category => category.slug === profile.activeSlug) || categoryTabs[0]

const stats = [
  {
    key: 'publicProfile.records',
    count: profile.totals.records,
  },
  {
    key: 'publicProfile.categoriesCount',
    count: profile.totals.categories,
  },
  {
    key: 'publicProfile.listsCount',
    count: profile.totals.lists,
  },
]
</script>
