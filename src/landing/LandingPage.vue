<template>
  <SiteNav />
  <main id="top">
    <HeroIntro />
    <Showcase />
    <CategoriesSection />
    <ImportsSection />
    <McpSection />
    <FeatureBento />
    <PeopleSection />
    <PrivacyStatement />
    <SourceSection />
    <FaqSection />
  </main>
  <SiteFooter />
</template>

<script setup>
import SiteNav from './components/SiteNav.vue'
import HeroIntro from './components/HeroIntro.vue'
import Showcase from './components/Showcase.vue'
import CategoriesSection from './components/CategoriesSection.vue'
import FeatureBento from './components/FeatureBento.vue'
import ImportsSection from './components/ImportsSection.vue'
import McpSection from './components/McpSection.vue'
import PeopleSection from './components/PeopleSection.vue'
import PrivacyStatement from './components/PrivacyStatement.vue'
import SourceSection from './components/SourceSection.vue'
import FaqSection from './components/FaqSection.vue'
import SiteFooter from './components/SiteFooter.vue'
</script>
