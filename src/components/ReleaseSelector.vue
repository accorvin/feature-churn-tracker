<template>
  <div class="bg-white rounded-lg shadow-sm border border-gray-200 p-4 mb-6">
    <div class="flex items-center justify-between mb-3">
      <h2 class="text-sm font-semibold text-gray-700 uppercase tracking-wide">Releases</h2>
      <button
        v-if="!editing"
        @click="startEditing"
        class="text-sm text-primary-600 hover:text-primary-700"
      >
        Edit
      </button>
      <div v-else class="flex gap-2">
        <button @click="saveEdits" class="text-sm text-primary-600 hover:text-primary-700 font-medium">Save</button>
        <button @click="cancelEdits" class="text-sm text-gray-500 hover:text-gray-700">Cancel</button>
      </div>
    </div>

    <div v-if="!editing" class="flex flex-wrap gap-2">
      <button
        v-for="release in releases"
        :key="release.name"
        @click="toggleRelease(release.name)"
        :class="[
          'px-3 py-1.5 rounded-full text-sm font-medium border transition-colors',
          isSelected(release.name)
            ? 'bg-primary-100 border-primary-300 text-primary-700'
            : 'bg-gray-50 border-gray-200 text-gray-600 hover:bg-gray-100'
        ]"
      >
        {{ release.name }}
        <span v-if="release.status === 'shipped'" class="ml-1 text-xs text-gray-400">(shipped)</span>
      </button>
      <span v-if="releases.length === 0" class="text-sm text-gray-500">
        No releases configured. Click Edit to add releases.
      </span>
    </div>

    <div v-else>
      <ReleaseDateEditor
        :releases="editableReleases"
        :versions="versions"
        @update:releases="editableReleases = $event"
      />
    </div>
  </div>
</template>

<script setup>
import { ref } from 'vue'
import ReleaseDateEditor from './ReleaseDateEditor.vue'

const props = defineProps({
  releases: { type: Array, default: () => [] },
  selectedReleases: { type: Array, default: () => [] },
  versions: { type: Array, default: () => [] }
})

const emit = defineEmits(['update:selectedReleases', 'update:releases'])

const editing = ref(false)
const editableReleases = ref([])

function isSelected(name) {
  return props.selectedReleases.includes(name)
}

function toggleRelease(name) {
  const current = [...props.selectedReleases]
  const idx = current.indexOf(name)
  if (idx >= 0) {
    current.splice(idx, 1)
  } else {
    current.push(name)
  }
  emit('update:selectedReleases', current)
}

function saveEdits() {
  emit('update:releases', editableReleases.value)
  editing.value = false
}

function cancelEdits() {
  editing.value = false
}

function startEditing() {
  editableReleases.value = JSON.parse(JSON.stringify(props.releases))
  editing.value = true
}
</script>
