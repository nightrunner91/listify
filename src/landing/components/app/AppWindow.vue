<template>
  <div class="ui lf-app lf-app--stage" role="img" aria-label="The Listify app, drawn in the page: its sidebar and the screen picked above">
    <AppTopBar flag />
    <div class="lf-shell lf-shell--wide">
      <AppSider />
      <div class="lf-main">
        <CollectionScreen id="panel-collection" />
        <ShowsScreen />
        <ListScreen />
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

/* The full app window in the hero: one top bar, the sidebar, and the three screens the tab player
   steps through. All three stay in the DOM; the player moves aria-hidden and the current class. */
</script>
