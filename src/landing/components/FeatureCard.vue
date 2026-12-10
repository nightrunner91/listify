<template>
  <article class="card card--row card--open" :data-demo="demo">
    <h3>{{ title }}</h3>
    <p>{{ text }}</p>
    <div class="panel panel--flush">
      <div class="ui lf-frag" role="img" :aria-label="label">
        <slot />
      </div>
    </div>
  </article>
</template>

<script setup>
/* One bento tile: the claim, the line under it, and the app screen drawn in the panel below.
   `demo` names the loop featureDemos.js plays on the tile while the pointer is on it. */
defineProps({
  title: {
    type: String,
    required: true 
  },
  text: {
    type: String,
    required: true 
  },
  label: {
    type: String,
    required: true 
  },
  demo: {
    type: String,
    default: ''
  },
})
</script>
