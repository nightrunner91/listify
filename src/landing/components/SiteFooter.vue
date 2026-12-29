<template>
  <footer id="start" class="footer closing footer--dark ground-inverse" aria-labelledby="close-h">
    <div class="wrap">
      <div class="closing__cta close--type">
        <div class="section-head">
          <h2 id="close-h">
            {{ t('landing.footer.title') }}
          </h2>
          <p class="t-lead">
            {{ t('landing.footer.lead') }}
          </p>
        </div>
        <a class="btn btn--primary btn--xl btn--wide" href="/cabinet/#/register">{{ t('landing.footer.cta') }}<svg class="m-arrow" viewBox="0 0 12 12" aria-hidden="true"><path class="m-arrow__stem" d="M1 6h8" /><path class="m-arrow__head" d="M4.5 2.5 8 6l-3.5 3.5" /></svg></a>
      </div>
      <div class="closing__links">
        <div class="grid">
          <div class="span-4 stack-4">
            <a
              class="nav__logo"
              href="#top"
              aria-label="Listify"
            >
              <ly-brand-logo
                inverse
                alt=""
              />
            </a>
            <p class="footer__lede">
              {{ t('landing.footer.lede') }}
            </p>
          </div>
          <div class="span-3 footer__col">
            <h3>{{ t('landing.footer.columns.product') }}</h3>
            <ul>
              <li><a href="#top">{{ t('landing.footer.links.collection') }}</a></li>
              <li><a href="#categories">{{ t('landing.footer.links.categories') }}</a></li>
              <li><a href="/collections">{{ t('landing.footer.links.public') }}</a></li>
              <li><a href="#features">{{ t('landing.footer.links.features') }}</a></li>
              <li><a href="#imports">{{ t('landing.footer.links.imports') }}</a></li>
              <li><a href="#faq">{{ t('landing.footer.links.questions') }}</a></li>
            </ul>
          </div>
          <div class="span-3 footer__col">
            <h3>{{ t('landing.footer.columns.project') }}</h3>
            <ul>
              <li><a href="#source">{{ t('landing.footer.links.selfHost') }}</a></li>
              <li><a href="https://github.com/nightrunner91/listify">{{ t('landing.footer.links.github') }}</a></li>
              <li><a href="https://github.com/nightrunner91/listify/blob/main/LICENSE">{{ t('landing.footer.links.licence') }}</a></li>
            </ul>
          </div>
          <div class="span-2 footer__col">
            <h3>{{ t('landing.footer.columns.account') }}</h3>
            <ul>
              <li><a href="/cabinet/#/login">{{ t('landing.footer.links.signIn') }}</a></li>
              <li><a href="/cabinet/#/register">{{ t('landing.footer.links.register') }}</a></li>
            </ul>
          </div>
        </div>
        <div class="footer__legal">
          <span>&copy; 2026 Listify</span>
          <a href="https://github.com/nightrunner91/listify/blob/main/LICENSE">{{ t('landing.footer.links.licence') }}</a>
        </div>
      </div>
    </div>
  </footer>
</template>

<script setup>
import { useI18n } from 'vue-i18n'
import LyBrandLogo from '@/components/base/ly-logo/LyBrandLogo.vue'

const { t } = useI18n()
</script>
