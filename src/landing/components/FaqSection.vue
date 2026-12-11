<template>
  <section id="faq" class="section" aria-labelledby="faq-h">
    <div class="wrap grid grid--top">
      <div class="span-5">
        <div class="section-head">
          <h2 id="faq-h">
            Questions before you start.
          </h2>
          <p class="t-small muted">
            Something missing?
          </p>
          <a class="link lf-issue" href="https://github.com/nightrunner91/listify/issues"><img
            class="ic ic-ink"
            src="/assets/icons/github.svg"
            loading="lazy"
            alt=""
            width="16"
            height="16"
          >Open an issue</a>
        </div>
      </div>
      <div class="span-6 start-7 faq faq--accordion">
        <details v-for="(item, position) in items" :key="item.no" :open="position === 0">
          <summary>
            <span class="faq__no" aria-hidden="true">{{ item.no }}</span>{{ item.question }}<span class="faq__mark" aria-hidden="true">
              <svg class="faq__plus" viewBox="0 0 256 256"><use href="#i-plus" /></svg>
              <svg class="faq__cross" viewBox="0 0 256 256"><use href="#i-close" /></svg>
            </span>
          </summary>
          <p>{{ item.answer }}</p>
        </details>
      </div>
    </div>
  </section>
</template>

<script setup>
/* The questions as an accordion, the first answer open. js/faqAccordion.js keeps one open at a time.
   The list lives in data/faq.mjs because the build's FAQPage schema reads the same file. */
import { faqItems as items } from '../data/faq.mjs'
</script>
