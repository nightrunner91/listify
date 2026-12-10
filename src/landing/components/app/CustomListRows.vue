<template>
  <div class="lf-box">
    <div v-for="list in lists" :key="list.title" class="lf-listrow">
      <div><b>{{ list.title }}</b><small>{{ list.meta }}</small></div>
    </div>
  </div>
</template>

<script setup>
/* A custom list, or the pair of them, as the collection screen draws it. */
defineProps({
  lists: {
    type: Array,
    required: true 
  } 
})
</script>
