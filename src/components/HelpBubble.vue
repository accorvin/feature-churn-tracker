<template>
  <div class="relative inline-block">
    <button
      @click="open = !open"
      class="text-gray-400 hover:text-gray-600 transition-colors"
      title="Help"
    >
      <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
          d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
      </svg>
    </button>

    <Transition
      enter-active-class="transition ease-out duration-200"
      enter-from-class="opacity-0 scale-95"
      enter-to-class="opacity-100 scale-100"
      leave-active-class="transition ease-in duration-150"
      leave-from-class="opacity-100 scale-100"
      leave-to-class="opacity-0 scale-95"
    >
      <div
        v-if="open"
        class="absolute z-10 mt-2 w-80 bg-white rounded-lg shadow-lg border border-gray-200 p-4 text-sm text-gray-600 right-0"
      >
        <slot />
        <button
          @click="open = false"
          class="mt-2 text-xs text-gray-400 hover:text-gray-600"
        >
          Close
        </button>
      </div>
    </Transition>
  </div>
</template>

<script setup>
import { ref } from 'vue'
const open = ref(false)
</script>
