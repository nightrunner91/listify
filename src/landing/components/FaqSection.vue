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
            <span class="faq__no" aria-hidden="true">{{ item.no }}</span>{{ item.question }}<span class="faq__mark" aria-hidden="true"><svg
              viewBox="0 0 26 26"
              width="26"
              height="26"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              shape-rendering="crispEdges"
            ><path class="faq__plus" d="M7 13h12M13 7v12" /><path class="faq__cross" d="M8 8l10 10M18 8l-10 10" /></svg></span>
          </summary>
          <p>{{ item.answer }}</p>
        </details>
      </div>
    </div>
  </section>
</template>

<script setup>
/* The questions as an accordion, the first answer open. js/faqAccordion.js keeps one open at a time. */
const items = [
  {
    no: '01',
    question: 'What can I track in 7 categories?',
    answer: 'Games, TV shows, films, anime, manga, books and music, with a season and episode for TV.',
  },
  {
    no: '02',
    question: 'Is the media tracker free?',
    answer: 'The hosted instance is free to use. Create an account and add your first title.',
  },
  {
    no: '03',
    question: 'Can I export my media?',
    answer: 'Export it as JSON or CSV at any time. An import merges into your collection.',
  },
  {
    no: '04',
    question: 'Does Listify sell my media data?',
    answer: 'No ads, no trackers and no third-party sharing. The public profile is opt-in.',
  },
  {
    no: '05',
    question: 'Can I host the media tracker?',
    answer: 'Yes. It is open source under AGPL-3.0 and starts with Docker Compose.',
  },
  {
    no: '06',
    question: 'Do I need an account to use it?',
    answer: 'Yes. One account holds your collection, ratings and lists, and the same sign-in works on every device. A self-hosted instance keeps the account on your own server.',
  },
  {
    no: '07',
    question: 'Where does the metadata come from?',
    answer: 'Games, films and TV come from RAWG and TMDB, anime from Jikan, music from iTunes. The API keys stay on the server, never in the browser.',
  },
  {
    no: '08',
    question: 'Does it work on a phone?',
    answer: 'Yes. The collection, the season tracker and the custom lists reflow to a phone, and the account is the same one you use on a desktop.',
  },
  {
    no: '09',
    question: 'Can I delete my account and data?',
    answer: 'Yes. Delete the account and the collection, ratings and lists go with it. The settings offer a JSON or CSV export first.',
  },
]
</script>
