<template>
  <div class="ui lf-app lf-app--stage" role="img" :aria-label="t('landing.demo.windowAria')">
    <AppTopBar flag />
    <div class="lf-shell lf-shell--wide">
      <AppSider />
      <div class="lf-main">
        <CollectionScreen id="panel-collection" />
        <ShowsScreen />
        <ListScreen />
        <ProfileScreen />
      </div>
    </div>
  </div>
</template>

<script setup>
import AppTopBar from './AppTopBar.vue'
import AppSider from './AppSider.vue'
import CollectionScreen from './CollectionScreen.vue'
import ShowsScreen from './ShowsScreen.vue'
import ListScreen from './ListScreen.vue'
import ProfileScreen from './ProfileScreen.vue'
import { useI18n } from 'vue-i18n'

const { t } = useI18n()

/* The full app window in the hero: one top bar, the sidebar, and the four screens the tabs
   switch between. All four stay in the DOM; the tabs move aria-hidden and the current class. */
</script>
