<template>
  <section
    id="people"
    class="section people"
    aria-labelledby="people-h"
    :data-paused="paused ? '' : null"
  >
    <div class="wrap">
      <div class="section-head section-head--split ppl-head">
        <div>
          <h2 id="people-h">
            {{ t('landing.people.title') }}
          </h2>
          <p>
            {{ t('landing.people.lead') }}
          </p>
        </div>
        <div class="ppl-actions">
          <a
            class="link"
            href="/cabinet/#/collections"
          >{{ t('landing.people.browse') }}</a>
          <button
            class="ppl-pause"
            type="button"
            :aria-pressed="paused"
            :aria-label="paused ? t('landing.people.play') : t('landing.people.pause')"
            @click="paused = !paused"
          >
            <svg
              class="ppl-pause__pause"
              viewBox="0 0 256 256"
              aria-hidden="true"
            ><use href="#i-pause" /></svg>
            <svg
              class="ppl-pause__play"
              viewBox="0 0 256 256"
              aria-hidden="true"
            ><use href="#i-play" /></svg>
          </button>
        </div>
      </div>

      <div
        class="ppl-rails"
        role="group"
        :aria-label="t('landing.people.publicLabel')"
      >
        <div
          v-for="row in rows"
          :key="row.dir"
          class="ppl-rail"
          :data-dir="row.dir"
        >
          <div class="ppl-track">
            <ul class="ppl-set">
              <li
                v-for="person in row.people"
                :key="person.handle"
              >
                <PersonCard :person="person" />
              </li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  </section>
</template>

<script setup>
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import PersonCard from './PersonCard.vue'
import {
  rowLeft, rowRight 
} from '../data/people.js'

/* Two ribbons of public profiles, full width, drifting in opposite directions. js/peopleRows.js
   copies each set for the seamless loop, moves the two rails, pauses them on hover and focus, and
   stays still under reduced motion. The copies are hidden from assistive tech and the tab order, so
   only the first set is read and reached by the keyboard. */
const rows = [
  {
    dir: 'right',
    people: rowRight 
  },
  {
    dir: 'left',
    people: rowLeft 
  },
]

const paused = ref(false)
const { t } = useI18n()
</script>
