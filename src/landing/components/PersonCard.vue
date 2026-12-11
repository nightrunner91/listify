<template>
  <a
    class="ppl-card"
    :href="`/cabinet/#/u/${person.handle}`"
    :style="{ '--u': person.colour }"
  >
    <span class="ppl-card__top">
      <span class="ppl-card__av">
        <img
          :src="`/assets/avatars/${person.handle}.svg`"
          alt=""
          width="52"
          height="52"
          loading="lazy"
          decoding="async"
        >
      </span>
      <span class="ppl-card__id">
        <span class="ppl-card__name">{{ person.name }}</span>
        <span class="ppl-card__handle">
          <span class="ppl-card__at">@{{ person.handle }}</span>
          <span class="ppl-card__total"> · {{ t('landing.people.total', { count: person.total }) }}</span>
        </span>
      </span>
      <svg
        class="ppl-card__arrow"
        viewBox="0 0 256 256"
        aria-hidden="true"
      ><use href="#i-chev" /></svg>
    </span>

    <span class="ppl-card__cats">
      <span
        v-for="cat in topCats"
        :key="cat.slug"
        class="ppl-cat"
      >
        <svg
          viewBox="0 0 256 256"
          aria-hidden="true"
          :style="{ color: cat.colour }"
        ><use :href="`#${cat.icon}`" /></svg>
        {{ t(cat.key) }} <b>{{ cat.count }}</b>
      </span>
    </span>

    <span class="ppl-card__titles">{{ person.titles }}</span>
  </a>
</template>

<script setup>
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { categories } from '../data/categories.js'

/* One profile card in the drifting rows: who, how much, which three categories, and three titles
   from the shelf. The whole card is the link. js/peopleRows.js copies the set for the loop and takes
   the copies out of the tab order, so the card a keyboard reaches is always one of these five. */
const props = defineProps({
  person: {
    type: Object,
    required: true,
  },
})

const bySlug = new Map(categories.map(category => [category.slug, category]))
const topCats = computed(() => props.person.top.map(entry => ({
  ...bySlug.get(entry.slug),
  count: entry.count,
})))
const { t } = useI18n()
</script>
