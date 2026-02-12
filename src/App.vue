<template>
  <AuthGuard>
    <div class="min-h-screen bg-gray-100">
      <AppHeader
        :lastUpdated="lastUpdated"
        :refreshing="refreshing"
        @refresh="handleRefresh"
      />
      <TopNav :activeView="activeView" @navigate="activeView = $event" />

      <main class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <ReleaseSelector
          :releases="releases"
          :selectedReleases="selectedReleases"
          :versions="versions"
          @update:selectedReleases="selectedReleases = $event"
          @update:releases="handleReleasesUpdate"
        />

        <div v-if="activeView === 'stability'">
          <ReleaseStabilityChart
            :changelogs="changelogs"
            :selectedReleases="selectedReleases"
            :releases="releases"
          />
        </div>

        <div v-else-if="activeView === 'churn'">
          <ChurnRateDashboard
            :changelogs="changelogs"
            :selectedReleases="selectedReleases"
            :releases="releases"
          />
        </div>

        <div v-else-if="activeView === 'features'">
          <FeatureDetailTable
            :changelogs="changelogs"
            :selectedReleases="selectedReleases"
          />
        </div>
      </main>

      <Toast ref="toast" />
      <LoadingOverlay :visible="refreshing" message="Fetching data from Jira..." />
    </div>
  </AuthGuard>
</template>

<script setup>
import { ref, watch } from 'vue'
import AuthGuard from './components/AuthGuard.vue'
import AppHeader from './components/AppHeader.vue'
import TopNav from './components/TopNav.vue'
import ReleaseSelector from './components/ReleaseSelector.vue'
import ReleaseStabilityChart from './components/ReleaseStabilityChart.vue'
import ChurnRateDashboard from './components/ChurnRateDashboard.vue'
import FeatureDetailTable from './components/FeatureDetailTable.vue'
import Toast from './components/Toast.vue'
import LoadingOverlay from './components/LoadingOverlay.vue'
import { useChurnData } from './composables/useChurnData'

const activeView = ref(localStorage.getItem('churn-active-view') || 'stability')
const toast = ref(null)

watch(activeView, (v) => localStorage.setItem('churn-active-view', v))

const {
  releases,
  selectedReleases,
  changelogs,
  versions,
  lastUpdated,
  refreshing,
  loadReleases,
  loadChangelogs,
  refreshData,
  saveReleases
} = useChurnData()

// Load initial data
loadReleases()

// Reload changelogs when selected releases change
watch(selectedReleases, () => {
  loadChangelogs()
}, { deep: true })

async function handleRefresh() {
  try {
    await refreshData()
    toast.value?.show('Data refreshed successfully', 'success')
  } catch (err) {
    toast.value?.show(err.message, 'error')
  }
}

async function handleReleasesUpdate(updated) {
  try {
    await saveReleases(updated)
    toast.value?.show('Releases saved', 'success')
  } catch (err) {
    toast.value?.show(err.message, 'error')
  }
}
</script>
