<template>
  <div class="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
    <div class="flex items-center justify-between mb-4">
      <h2 class="text-lg font-semibold text-gray-900">Feature Details</h2>
      <div class="flex items-center gap-3">
        <input
          v-model="searchQuery"
          type="text"
          placeholder="Search features..."
          class="text-sm border border-gray-300 rounded-lg px-3 py-1.5 w-64"
        />
        <HelpBubble>
          <p class="mb-2 font-medium text-gray-700">Feature Detail Table</p>
          <p>Red rows indicate features moved 3+ times. Click a key to open in Jira.</p>
          <p class="mt-2">Click column headers to sort. Expand rows to see full release history.</p>
        </HelpBubble>
      </div>
    </div>

    <div v-if="filteredFeatures.length > 0" class="overflow-x-auto">
      <table class="w-full text-sm">
        <thead>
          <tr class="border-b border-gray-200">
            <th class="text-left py-2 px-3 font-medium text-gray-600 cursor-pointer select-none" @click="toggleSort('key')">
              Key {{ sortIcon('key') }}
            </th>
            <th class="text-left py-2 px-3 font-medium text-gray-600 cursor-pointer select-none" @click="toggleSort('summary')">
              Summary {{ sortIcon('summary') }}
            </th>
            <th class="text-left py-2 px-3 font-medium text-gray-600 cursor-pointer select-none" @click="toggleSort('currentRelease')">
              Current Release {{ sortIcon('currentRelease') }}
            </th>
            <th class="text-left py-2 px-3 font-medium text-gray-600 cursor-pointer select-none" @click="toggleSort('moves')">
              Moves {{ sortIcon('moves') }}
            </th>
            <th class="text-left py-2 px-3 font-medium text-gray-600 cursor-pointer select-none" @click="toggleSort('team')">
              Team {{ sortIcon('team') }}
            </th>
          </tr>
        </thead>
        <tbody>
          <template v-for="feature in filteredFeatures" :key="feature.key">
            <tr
              class="border-b border-gray-100 even:bg-gray-50 hover:outline hover:outline-2 hover:outline-blue-400 hover:-outline-offset-2 cursor-pointer"
              @click="toggleExpand(feature.key)"
            >
              <td class="py-2 px-3">
                <a
                  :href="feature.url"
                  target="_blank"
                  rel="noopener"
                  class="text-primary-600 hover:text-primary-700 font-medium"
                  @click.stop
                >
                  {{ feature.key }}
                </a>
              </td>
              <td class="py-2 px-3 max-w-md truncate">{{ feature.summary }}</td>
              <td class="py-2 px-3">{{ feature.currentTargetReleases.join(', ') || 'None' }}</td>
              <td class="py-2 px-3 font-medium">{{ feature.moveCount }}</td>
              <td class="py-2 px-3">{{ feature.team || '-' }}</td>
            </tr>
            <tr v-if="expandedKeys.has(feature.key)" :key="feature.key + '-detail'">
              <td colspan="5" class="py-3 px-6 bg-gray-50">
                <div class="text-xs space-y-1">
                  <div class="font-medium text-gray-700 mb-2">Release History:</div>
                  <div v-if="feature.releaseHistory.length === 0" class="text-gray-500 italic">
                    No release changes recorded.
                  </div>
                  <div
                    v-for="(entry, i) in feature.releaseHistory"
                    :key="i"
                    class="flex gap-4"
                  >
                    <span class="text-gray-400 w-36 shrink-0">{{ formatDate(entry.timestamp) }}</span>
                    <span>
                      <span class="text-red-500">{{ entry.from?.join(', ') || 'None' }}</span>
                      <span class="mx-1 text-gray-400">&rarr;</span>
                      <span class="text-green-600">{{ entry.to?.join(', ') || 'None' }}</span>
                    </span>
                    <span class="text-gray-400">by {{ entry.author || 'unknown' }}</span>
                  </div>
                </div>
              </td>
            </tr>
          </template>
        </tbody>
      </table>
    </div>

    <div v-else class="flex items-center justify-center h-64 text-gray-500">
      <p v-if="allFeatures.length === 0">Select releases and refresh data to see feature details.</p>
      <p v-else>No features match your search.</p>
    </div>
  </div>
</template>

<script setup>
import { ref, computed } from 'vue'
import { countMoves } from '../utils/churnCalculator'
import HelpBubble from './HelpBubble.vue'

const props = defineProps({
  changelogs: { type: Object, default: () => ({}) },
  selectedReleases: { type: Array, default: () => [] }
})

const searchQuery = ref('')
const sortField = ref('moves')
const sortDir = ref('desc')
const expandedKeys = ref(new Set())

const allFeatures = computed(() => {
  const featureMap = new Map()

  for (const releaseName of props.selectedReleases) {
    const changelog = props.changelogs[releaseName]
    if (!changelog?.features) continue

    for (const feature of changelog.features) {
      if (!featureMap.has(feature.key)) {
        featureMap.set(feature.key, {
          ...feature,
          moveCount: countMoves(feature)
        })
      }
    }
  }

  return Array.from(featureMap.values())
})

const filteredFeatures = computed(() => {
  let result = allFeatures.value

  if (searchQuery.value) {
    const q = searchQuery.value.toLowerCase()
    result = result.filter(f =>
      f.key.toLowerCase().includes(q) ||
      f.summary.toLowerCase().includes(q) ||
      (f.team && f.team.toLowerCase().includes(q)) ||
      (f.assignee && f.assignee.toLowerCase().includes(q))
    )
  }

  const field = sortField.value
  const dir = sortDir.value === 'asc' ? 1 : -1

  result = [...result].sort((a, b) => {
    let va, vb
    if (field === 'moves') {
      va = a.moveCount; vb = b.moveCount
    } else if (field === 'currentRelease') {
      va = a.currentTargetReleases.join(','); vb = b.currentTargetReleases.join(',')
    } else {
      va = a[field] || ''; vb = b[field] || ''
    }
    if (va < vb) return -1 * dir
    if (va > vb) return 1 * dir
    return 0
  })

  return result
})

function toggleSort(field) {
  if (sortField.value === field) {
    sortDir.value = sortDir.value === 'asc' ? 'desc' : 'asc'
  } else {
    sortField.value = field
    sortDir.value = field === 'moves' ? 'desc' : 'asc'
  }
}

function sortIcon(field) {
  if (sortField.value !== field) return ''
  return sortDir.value === 'asc' ? '\u25B2' : '\u25BC'
}

function toggleExpand(key) {
  const next = new Set(expandedKeys.value)
  if (next.has(key)) {
    next.delete(key)
  } else {
    next.add(key)
  }
  expandedKeys.value = next
}

function formatDate(iso) {
  if (!iso) return ''
  const d = new Date(iso)
  return d.toLocaleDateString('en-US', {
    year: 'numeric', month: 'short', day: 'numeric'
  })
}
</script>
