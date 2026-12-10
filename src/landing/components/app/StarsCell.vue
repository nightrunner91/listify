<template>
  <span class="lf-stars"><svg
    v-for="star in 5"
    :key="star"
    class="lf-star"
    :class="{ 'is-off': star > stars }"
    viewBox="0 0 256 256"
  ><use href="#i-star" /></svg></span>
</template>

<script setup>
/* Five stars, the first `stars` of them lit. */
defineProps({
  stars: {
    type: Number,
    required: true 
  } 
})
</script>
