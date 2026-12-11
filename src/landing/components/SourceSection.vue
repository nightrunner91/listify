<template>
  <section id="source" class="section" aria-labelledby="source-h">
    <div class="wrap grid grid--middle">
      <div class="span-6">
        <div class="section-head">
          <h2 id="source-h">
            {{ t('landing.source.title') }} <span class="muted">{{ t('landing.source.titleMuted') }}</span>
          </h2>
          <p>{{ t('landing.source.lead') }}</p>
        </div>
        <div class="lf-tech">
          <a href="https://vuejs.org/"><img
            class="ic ic-40"
            src="/assets/icons/vue.svg"
            loading="lazy"
            alt=""
            width="40"
            height="35"
          ><span>Vue</span></a>
          <a href="https://fastify.dev/"><img
            class="ic ic-40 ic-ink"
            src="/assets/icons/fastify.svg"
            loading="lazy"
            alt=""
            width="40"
            height="26"
          ><span>Fastify</span></a>
          <a href="https://www.postgresql.org/"><img
            class="ic ic-40"
            src="/assets/icons/postgres.svg"
            loading="lazy"
            alt=""
            width="39"
            height="40"
          ><span>PostgreSQL</span></a>
          <a href="https://orm.drizzle.team/"><img
            class="ic ic-40 ic-wide"
            src="/assets/icons/drizzle-orm.svg"
            loading="lazy"
            alt=""
            width="40"
            height="21"
          ><span>Drizzle</span></a>
        </div>
        <p style="margin-top: 28px">
          <a class="link" href="https://github.com/nightrunner91/listify">{{ t('landing.source.viewSource') }}</a>
        </p>
      </div>
      <div class="span-6 start-7">
        <div class="stage stage--violet">
          <Terminal />
        </div>
      </div>
      <ul class="rows span-12 lf-source-rows">
        <li><span class="rows__name">{{ t('landing.source.rows.requirements.name') }}<small>{{ t('landing.source.rows.requirements.note') }}</small></span><span class="rows__value">{{ t('landing.source.rows.requirements.value') }}</span></li>
        <li><span class="rows__name">{{ t('landing.source.rows.keys.name') }}<small>{{ t('landing.source.rows.keys.note') }}</small></span><span class="rows__value">{{ t('landing.source.rows.keys.value') }}</span></li>
        <li><span class="rows__name">{{ t('landing.source.rows.licence.name') }}<small>{{ t('landing.source.rows.licence.note') }}</small></span><span class="rows__value">{{ t('landing.source.rows.licence.value') }}</span></li>
      </ul>
    </div>
  </section>
</template>

<script setup>
import { useI18n } from 'vue-i18n'
import Terminal from './app/Terminal.vue'

const { t } = useI18n()

/* Run it yourself: the stack, the quick start, the three facts about hosting. */
</script>
