<template>
  <div class="lf-modal">
    <div class="lf-modal__head">
      <span class="lf-modal__title">{{ t('publicProfile.shareModalTitle') }}</span><span class="lf-x"><svg viewBox="0 0 256 256"><use href="#i-close" /></svg></span>
    </div>
    <div class="lf-modal__body">
      <div class="lf-share">
        <div class="lf-share__row">
          <div><b>{{ t('publicProfile.visibilityLabel') }}</b><small class="lf-share__hint"><span>{{ t('publicProfile.visibilityOn') }}</span><span>{{ t('publicProfile.visibilityOff') }}</span></small></div><span class="lf-switch"><i /></span>
        </div>
        <div class="lf-inputgroup">
          <span class="lf-prefix">@</span><span class="lf-handle"><span class="lf-typed">reader</span></span><span class="lf-save">{{ t('publicProfile.save') }}</span>
        </div>
        <span class="lf-link"><svg viewBox="0 0 256 256"><use href="#i-external" /></svg>{{ t('publicProfile.viewPublicProfile') }}</span>
      </div>
    </div>
  </div>
</template>

<script setup>
import { useI18n } from 'vue-i18n'

/* The share dialog: the profile made public, the handle, the link out. */
const { t } = useI18n()
</script>
