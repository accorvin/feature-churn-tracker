import { ref, computed } from 'vue'
import {
  getReleases as apiGetReleases,
  saveReleases as apiSaveReleases,
  getChangelog,
  getVersions,
  refreshFromJira
} from '../services/api'
import { sortVersions } from '../utils/versionSort'

const releases = ref([])
const selectedReleases = ref([])
const changelogs = ref({})
const versions = ref([])
const refreshing = ref(false)

// Persisted selected releases
const savedSelection = localStorage.getItem('churn-selected-releases')
if (savedSelection) {
  try {
    selectedReleases.value = JSON.parse(savedSelection)
  } catch (_) { /* ignore */ }
}

export function useChurnData() {
  const lastUpdated = computed(() => {
    for (const name of selectedReleases.value) {
      if (changelogs.value[name]?.lastUpdated) {
        return changelogs.value[name].lastUpdated
      }
    }
    return null
  })

  async function loadReleases() {
    try {
      const data = await apiGetReleases()
      releases.value = data.releases || []

      // Auto-select all releases if none selected
      if (selectedReleases.value.length === 0 && releases.value.length > 0) {
        selectedReleases.value = releases.value.map(r => r.name)
      }

      // Also fetch versions for the editor
      try {
        const vData = await getVersions()
        versions.value = (vData.versions || [])
          .filter(v => v.name && v.name.startsWith('rhoai-'))
          .sort((a, b) => {
            const sorted = sortVersions([a.name, b.name])
            return sorted[0] === a.name ? -1 : 1
          })
      } catch (err) {
        console.warn('Failed to fetch Jira versions (non-critical, you can type release names manually):', err.message)
      }

      // Load changelogs for selected releases
      await loadChangelogs()
    } catch (error) {
      console.error('Failed to load releases:', error)
      throw error
    }
  }

  async function loadChangelogs() {
    // Persist selection
    localStorage.setItem('churn-selected-releases', JSON.stringify(selectedReleases.value))

    const results = await Promise.allSettled(
      selectedReleases.value.map(async (name) => {
        const data = await getChangelog(name)
        return { name, data }
      })
    )

    const newChangelogs = {}
    for (const result of results) {
      if (result.status === 'fulfilled' && result.value.data) {
        newChangelogs[result.value.name] = result.value.data
      }
    }
    changelogs.value = newChangelogs
  }

  async function refreshData() {
    if (releases.value.length === 0) {
      throw new Error('No releases configured. Add releases first.')
    }

    refreshing.value = true
    try {
      await refreshFromJira(releases.value)
      await loadChangelogs()
    } finally {
      refreshing.value = false
    }
  }

  async function saveReleases(updated) {
    await apiSaveReleases(updated)
    releases.value = updated
  }

  return {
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
  }
}
