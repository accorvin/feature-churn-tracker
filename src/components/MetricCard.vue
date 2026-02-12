<template>
  <div class="bg-white rounded-lg shadow-sm border border-gray-200 p-4">
    <div class="text-sm text-gray-500 mb-1">{{ label }}</div>
    <div class="text-2xl font-bold" :class="valueClass">{{ displayValue }}</div>
    <div v-if="subtitle" class="text-xs text-gray-400 mt-1">{{ subtitle }}</div>
  </div>
</template>

<script setup>
import { computed } from 'vue'

const props = defineProps({
  label: String,
  value: [Number, String],
  format: { type: String, default: 'number' },
  subtitle: String,
  colorThreshold: { type: Object, default: null }
})

const displayValue = computed(() => {
  if (props.format === 'percent') return `${props.value}%`
  return props.value
})

const valueClass = computed(() => {
  if (!props.colorThreshold) return 'text-gray-900'
  const val = Number(props.value)
  if (val <= props.colorThreshold.good) return 'text-green-600'
  if (val <= props.colorThreshold.warn) return 'text-amber-600'
  return 'text-red-600'
})
</script>
