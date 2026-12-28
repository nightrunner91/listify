<script setup>
import { NLayout } from 'naive-ui'
import LyHeader from '@/components/layout/ly-header/LyHeader.vue'
import LySider from '@/components/layout/ly-sider/LySider.vue'
import LyContent from '@/components/layout/ly-content/LyContent.vue'
import LyControls from '@/components/layout/ly-controls/LyControls.vue'
</script>

<template>
  <n-layout position="absolute">
    <ly-header />
    <n-layout
      has-sider
      position="absolute"
      style="top: 56px;"
    >
      <ly-sider />
      <ly-content />
      <ly-controls />
    </n-layout>
  </n-layout>
</template>
