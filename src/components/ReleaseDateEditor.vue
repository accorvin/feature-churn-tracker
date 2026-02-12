<template>
  <div class="space-y-3">
    <div
      v-for="(release, index) in releases"
      :key="index"
      class="flex items-center gap-3 p-2 bg-gray-50 rounded"
    >
      <input
        type="text"
        :value="release.name"
        @input="handleNameInput(index, $event)"
        @change="updateRelease(index, 'name', $event.target.value.trim())"
        :list="'version-list-' + index"
        placeholder="e.g. rhoai-3.5"
        class="flex-1 text-sm border border-gray-300 rounded px-2 py-1.5"
      />
      <datalist :id="'version-list-' + index">
        <option v-for="v in availableVersions(release.name)" :key="v.name" :value="v.name" />
      </datalist>

      <input
        type="date"
        :value="release.releaseDate || ''"
        @change="updateRelease(index, 'releaseDate', $event.target.value || null)"
        class="text-sm border border-gray-300 rounded px-2 py-1.5"
        placeholder="Release date"
      />

      <select
        :value="release.status"
        @change="updateRelease(index, 'status', $event.target.value)"
        class="text-sm border border-gray-300 rounded px-2 py-1.5"
      >
        <option value="active">Active</option>
        <option value="shipped">Shipped</option>
      </select>

      <button
        @click="removeRelease(index)"
        class="text-red-500 hover:text-red-700 p-1"
        title="Remove"
      >
        <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
        </svg>
      </button>
    </div>

    <button
      @click="addRelease"
      class="text-sm text-primary-600 hover:text-primary-700 font-medium"
    >
      + Add release
    </button>
  </div>
</template>

<script setup>
const props = defineProps({
  releases: { type: Array, default: () => [] },
  versions: { type: Array, default: () => [] }
})

const emit = defineEmits(['update:releases'])

function handleNameInput(index, event) {
  const value = event.target.value.trim()
  // Check if the value matches a known version (user selected from datalist)
  const isKnownVersion = props.versions.some(v => v.name === value)
  if (isKnownVersion) {
    updateRelease(index, 'name', value)
    event.target.blur()
  }
}

function updateRelease(index, field, value) {
  const updated = [...props.releases]
  updated[index] = { ...updated[index], [field]: value }
  emit('update:releases', updated)
}

function removeRelease(index) {
  const updated = props.releases.filter((_, i) => i !== index)
  emit('update:releases', updated)
}

function addRelease() {
  emit('update:releases', [...props.releases, { name: '', releaseDate: null, status: 'active' }])
}

function availableVersions(currentName) {
  const usedNames = new Set(props.releases.map(r => r.name).filter(n => n && n !== currentName))
  return props.versions.filter(v => !usedNames.has(v.name))
}
</script>
