<template>
  <header class="bg-white shadow-sm border-b border-gray-200">
    <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
      <div class="flex items-center justify-between h-16">
        <div class="flex items-center gap-3">
          <h1 class="text-xl font-bold text-gray-900">Feature Churn Tracker</h1>
          <span v-if="lastUpdated" class="text-sm text-gray-500">
            Updated {{ formatDate(lastUpdated) }}
          </span>
        </div>

        <div class="flex items-center gap-4">
          <button
            @click="$emit('refresh')"
            :disabled="refreshing"
            class="inline-flex items-center px-4 py-2 bg-primary-600 text-white text-sm font-medium rounded-lg hover:bg-primary-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            <svg v-if="refreshing" class="animate-spin -ml-1 mr-2 h-4 w-4 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
              <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>
              <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"></path>
            </svg>
            {{ refreshing ? 'Refreshing...' : 'Refresh' }}
          </button>

          <div class="flex items-center gap-2">
            <span class="text-sm text-gray-600">{{ user?.email }}</span>
            <button
              @click="signOut"
              class="text-sm text-gray-500 hover:text-gray-700 underline"
            >
              Sign out
            </button>
          </div>
        </div>
      </div>
    </div>
  </header>
</template>

<script setup>
import { useAuth } from '../composables/useAuth'

const { user, signOut } = useAuth()

defineProps({
  lastUpdated: String,
  refreshing: Boolean
})

defineEmits(['refresh'])

function formatDate(iso) {
  if (!iso) return ''
  const d = new Date(iso)
  return d.toLocaleDateString('en-US', {
    month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit'
  })
}
</script>
