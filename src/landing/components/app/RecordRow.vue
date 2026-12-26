<template>
  <div v-if="variant === 'stage'" class="lf-row">
    <div class="lf-row__left">
      <span class="lf-row__idx">{{ index }}</span>
      <div class="lf-row__main">
        <div class="lf-row__title">
          {{ record.title }}
        </div>
      </div>
      <span v-if="record.season || record.episode" class="lf-se lf-row__se"><span class="lf-se__l">S</span><span class="lf-se__v">{{ record.season }}</span><span class="lf-se__l">E</span><span class="lf-se__v"><template v-if="step"><span class="lf-se__num"><span>{{ record.episode }}</span><span>{{ record.episode + 1 }}</span></span></template><template v-else>{{ record.episode }}</template></span><span class="lf-se__plus"><svg viewBox="0 0 256 256"><use href="#i-plus" /></svg></span></span>
    </div>
    <div class="lf-row__right">
      <span class="lf-row__metrics"><StarsCell :stars="record.stars" /><svg v-if="record.heart" class="lf-heart is-on" viewBox="0 0 256 256"><use href="#i-heart" /></svg></span><StatusCycle v-if="cycle" /><span v-else class="lf-status lf-row__status" :class="{ 'is-live': record.live }"><svg viewBox="0 0 256 256"><use :href="'#' + statuses[record.status].icon" /></svg>{{ t(statuses[record.status].labelKey) }}</span>
    </div>
  </div>
  <div v-else class="lf-row">
    <span class="lf-row__idx">{{ index }}</span>
    <div class="lf-row__main">
      <div class="lf-row__title">
        {{ record.title }}
      </div><div class="lf-row__under">
        <StarsCell :stars="record.stars" /><svg v-if="record.heart" class="lf-heart is-on" viewBox="0 0 256 256"><use href="#i-heart" /></svg>
      </div>
    </div>
    <div class="lf-row__right">
      <span v-if="record.season || record.episode" class="lf-se"><span class="lf-se__l">S</span><span class="lf-se__v">{{ record.season }}</span><span class="lf-se__l">E</span><span class="lf-se__v"><template v-if="step"><span class="lf-se__num"><span>{{ record.episode }}</span><span>{{ record.episode + 1 }}</span></span></template><template v-else>{{ record.episode }}</template></span><span class="lf-se__plus"><svg viewBox="0 0 256 256"><use href="#i-plus" /></svg></span></span><StatusCycle v-if="cycle" /><span v-else class="lf-status" :class="{ 'is-live': record.live }"><svg viewBox="0 0 256 256"><use :href="'#' + statuses[record.status].icon" /></svg>{{ t(statuses[record.status].labelKey) }}</span>
    </div>
  </div>
</template>

<script setup>
import StarsCell from './StarsCell.vue'
import StatusCycle from './StatusCycle.vue'
import { statuses } from '../../data/demo.js'
import { useI18n } from 'vue-i18n'

/* One record. The stage draws it as two halves (index, title and progress on the left; rating and
   status on the right); the bento's tiles draw it as one line with the rating under the title. The
   markup differs, the data does not. `step` stacks the next episode under the current one, so the
   features tile can count up without the row changing width; `cycle` shows the row's status as the
   list of choices the status tile runs through. */
defineProps({
  record: {
    type: Object,
    required: true 
  },
  index: {
    type: Number,
    required: true 
  },
  variant: {
    type: String,
    default: 'stage' 
  },
  step: {
    type: Boolean,
    default: false
  },
  cycle: {
    type: Boolean,
    default: false
  },
})

const { t } = useI18n()
</script>
