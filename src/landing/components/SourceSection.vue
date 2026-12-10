<template>
  <section id="source" class="section" aria-labelledby="source-h">
    <div class="wrap grid grid--middle">
      <div class="span-6">
        <div class="section-head">
          <h2 id="source-h">
            Run it on your own server. <span class="muted">AGPL-3.0, Docker Compose, your own database.</span>
          </h2>
          <p>Listify is open source. Clone the repository, add your API keys, and start the frontend, the API and PostgreSQL with one command.</p>
        </div>
        <div class="lf-tech">
          <a href="https://vuejs.org/"><img
            class="ic ic-40"
            src="/assets/icons/vue.svg"
            loading="lazy"
            alt="Vue.js"
            width="40"
            height="35"
          ><span>Vue</span></a>
          <a href="https://fastify.dev/"><img
            class="ic ic-40 ic-ink"
            src="/assets/icons/fastify.svg"
            loading="lazy"
            alt="Fastify"
            width="40"
            height="26"
          ><span>Fastify</span></a>
          <a href="https://www.postgresql.org/"><img
            class="ic ic-40"
            src="/assets/icons/postgres.svg"
            loading="lazy"
            alt="PostgreSQL"
            width="39"
            height="40"
          ><span>PostgreSQL</span></a>
          <a href="https://orm.drizzle.team/"><img
            class="ic ic-40 ic-wide"
            src="/assets/icons/drizzle-orm.svg"
            loading="lazy"
            alt="Drizzle"
            width="40"
            height="21"
          ><span>Drizzle</span></a>
        </div>
        <p style="margin-top: 28px">
          <a class="link" href="https://github.com/nightrunner91/listify">View the source</a>
        </p>
      </div>
      <div class="span-6 start-7">
        <div class="stage stage--violet">
          <Terminal />
        </div>
      </div>
      <ul class="rows span-12 lf-source-rows">
        <li><span class="rows__name">Requirements<small>Docker with the Compose plugin</small></span><span class="rows__value">Nothing on the host</span></li>
        <li><span class="rows__name">API keys<small>RAWG and TMDB for search</small></span><span class="rows__value">Jikan and iTunes need none</span></li>
        <li><span class="rows__name">Licence<small>Fork it, change it, run it</small></span><span class="rows__value">AGPL-3.0</span></li>
      </ul>
    </div>
  </section>
</template>

<script setup>
import Terminal from './app/Terminal.vue'

/* Run it yourself: the stack, the quick start, the three facts about hosting. */
</script>
