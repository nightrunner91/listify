<script setup>
defineProps({
  inverse: {
    type: Boolean,
    default: false
  },
  alt: {
    type: String,
    default: 'Listify'
  }
})
</script>

<template>
  <span
    class="ly-brand-logo"
    :class="{ 'ly-brand-logo--inverse': inverse }"
  >
    <img
      class="ly-brand-logo__img ly-brand-logo__img--light"
      src="/assets/brand/listify-logo-light.svg"
      :alt="alt"
      width="1516"
      height="427"
      decoding="async"
    >
    <img
      class="ly-brand-logo__img ly-brand-logo__img--dark"
      src="/assets/brand/listify-logo-dark.svg"
      :alt="alt"
      width="1516"
      height="427"
      decoding="async"
    >
  </span>
</template>

<style lang="scss" scoped>
.ly-brand-logo {
  display: inline-flex;
  align-items: center;
  flex: none;
  line-height: 0;

  &__img {
    display: block;
    width: auto;
    max-width: none;
    height: var(--ly-brand-logo-height, 24px);
    object-fit: contain;

    &--dark {
      display: none;
    }
  }

  &--inverse &__img {
    &--light {
      display: none;
    }

    &--dark {
      display: block;
    }
  }
}
</style>

<style lang="scss">
html[data-theme="dark"] .ly-brand-logo:not(.ly-brand-logo--inverse) .ly-brand-logo__img--light {
  display: none;
}

html[data-theme="dark"] .ly-brand-logo:not(.ly-brand-logo--inverse) .ly-brand-logo__img--dark {
  display: block;
}
</style>
