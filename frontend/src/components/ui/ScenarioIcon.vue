<script setup lang="ts">
import AppIcon from './AppIcon.vue'

defineProps<{ scenarioId: string; size?: number }>()

const icons: Record<string, 'robot' | 'flame' | 'robotArm'> = {
  'scenario-01': 'robot',
  'scenario-02': 'flame',
  'scenario-03': 'robotArm',
}
</script>

<template>
  <AppIcon :name="icons[scenarioId] ?? 'grid'" :size="size" />
</template>
