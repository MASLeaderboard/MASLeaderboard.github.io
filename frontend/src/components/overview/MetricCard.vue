<script setup lang="ts">
  withDefaults(
    defineProps<{
      label: string
      value: string | number
      hint: string
      unit?: string
      tone?: 'blue' | 'orange' | 'violet' | 'green'
    }>(),
    {
      tone: 'blue',
    },
  )
</script>
<template>
  <article class="metric-card">
    <div
      class="metric-icon"
      :class="tone">
      <slot />
    </div>
    <div>
      <p>{{ label }}</p>
      <strong>{{ value }}<span v-if="unit" class="metric-unit">{{ unit }}</span></strong>
      <small class="font-semibold">{{ hint }}</small>
    </div>
  </article>
</template>

<style scoped>
  .metric-unit {
    margin-left: 5px;
    color: var(--muted);
    font-size: 13px;
    font-weight: 600;
  }
</style>
