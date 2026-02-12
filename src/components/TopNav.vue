<template>
  <nav class="bg-white border-b border-gray-200">
    <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
      <div class="flex space-x-8">
        <button
          v-for="tab in tabs"
          :key="tab.id"
          @click="$emit('navigate', tab.id)"
          :class="[
            'py-3 px-1 border-b-2 text-sm font-medium transition-colors',
            activeView === tab.id
              ? 'border-primary-600 text-primary-600'
              : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
          ]"
        >
          {{ tab.label }}
        </button>
      </div>
    </div>
  </nav>
</template>

<script setup>
defineProps({
  activeView: String
})

defineEmits(['navigate'])

const tabs = [
  { id: 'stability', label: 'Release Stability' },
  { id: 'churn', label: 'Churn Dashboard' },
  { id: 'features', label: 'Feature Details' }
]
</script>
