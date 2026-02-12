<template>
  <div v-if="loading" class="min-h-screen flex items-center justify-center bg-gray-100">
    <div class="text-center">
      <div class="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600 mx-auto mb-4"></div>
      <p class="text-gray-600">Loading...</p>
    </div>
  </div>

  <div v-else-if="!user" class="min-h-screen flex items-center justify-center bg-gray-100">
    <div class="bg-white rounded-lg shadow-lg p-8 max-w-md w-full mx-4">
      <h1 class="text-2xl font-bold text-gray-900 mb-2 text-center">Feature Churn Tracker</h1>
      <p class="text-gray-600 mb-6 text-center">Sign in with your Red Hat Google account to continue.</p>

      <div v-if="error" class="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded mb-4">
        {{ error }}
      </div>

      <button
        @click="signIn"
        class="w-full bg-primary-600 hover:bg-primary-700 text-white font-medium py-3 px-4 rounded-lg transition-colors"
      >
        Sign in with Google
      </button>
    </div>
  </div>

  <slot v-else></slot>
</template>

<script setup>
import { useAuth } from '../composables/useAuth'

const { user, loading, error, signIn } = useAuth()
</script>
