<script setup lang="ts">
  import { onBeforeUnmount, onMounted } from 'vue'
  import AppShell from './components/layout/AppShell.vue'
  import { useChallengeStore } from './stores/challenge'
  import { startAutoRefresh } from './lib/autoRefresh'

  const store = useChallengeStore()
  let stopAutoRefresh: (() => void) | undefined
  onMounted(() => {
    void store.load()
    stopAutoRefresh = startAutoRefresh(store.refresh)
  })
  onBeforeUnmount(() => stopAutoRefresh?.())
</script>

<template>
  <AppShell>
    <RouterView />
    </AppShell>
</template>
