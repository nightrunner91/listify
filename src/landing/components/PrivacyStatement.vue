<template>
  <section id="privacy" class="section statement ground-surface" aria-labelledby="privacy-h">
    <div class="wrap">
      <h2 id="privacy-h" class="mo-la__type">
        {{ t('landing.privacy.title') }} <span class="mo-la__accent">{{ t('landing.privacy.accent') }}</span>
      </h2>
      <ul class="mo-la__points">
        <li>
          <div class="mo-la__copy">
            <b>{{ t('landing.privacy.points.ads.title') }}</b><span>{{ t('landing.privacy.points.ads.text') }}</span>
          </div>
        </li>
        <li>
          <div class="mo-la__copy">
            <b>{{ t('landing.privacy.points.account.title') }}</b><span>{{ t('landing.privacy.points.account.text') }}</span>
          </div>
        </li>
        <li>
          <div class="mo-la__copy">
            <b>{{ t('landing.privacy.points.take.title') }}</b><span>{{ t('landing.privacy.points.take.text') }}</span>
          </div>
        </li>
      </ul>
    </div>
  </section>
</template>

<script setup>
import { useI18n } from 'vue-i18n'

const { t } = useI18n()
</script>
