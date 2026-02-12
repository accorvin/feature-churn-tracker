<template>
  <div>
    <div v-if="hasData">
      <div class="bg-white rounded-lg shadow-sm border border-gray-200 p-6 mb-6">
        <div class="flex items-center justify-between mb-4">
          <div class="flex items-center gap-2">
            <h2 class="text-lg font-semibold text-gray-900">Summary for</h2>
            <select
              v-model="summaryRelease"
              class="text-lg font-semibold text-gray-900 border border-gray-300 rounded px-2 py-1"
            >
              <option v-for="m in perReleaseMetrics" :key="m.name" :value="m.name">
                {{ m.name }}
              </option>
            </select>
          </div>
          <HelpBubble>
            <p class="mb-2 font-medium text-gray-700">Release Summary</p>
            <p>These metrics describe churn for the release selected above. Use the dropdown to switch between releases.</p>
            <ul class="mt-2 list-disc list-inside space-y-1">
              <li><strong>Total Moves</strong> — number of times features moved in or out of this release</li>
              <li><strong>% Features Moved</strong> — percentage of features ever associated with this release that had their target release changed</li>
              <li><strong>Net Churn</strong> — features moved in minus features moved out</li>
              <li><strong>3+ Moves</strong> — features that changed target release 3 or more times</li>
            </ul>
          </HelpBubble>
        </div>
        <div class="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <MetricCard
            label="Total Moves"
            :value="metrics.totalMoves"
            :colorThreshold="{ good: 10, warn: 25 }"
          />
          <MetricCard
            label="% Features Moved"
            :value="metrics.percentMoved"
            format="percent"
            :colorThreshold="{ good: 20, warn: 40 }"
          />
          <MetricCard
            label="Net Churn"
            :value="metrics.netChurn"
            subtitle="entries - departures"
          />
          <MetricCard
            label="3+ Moves"
            :value="metrics.highChurnCount"
            subtitle="features moved 3+ times"
            :colorThreshold="{ good: 2, warn: 5 }"
          />
        </div>
      </div>

      <div class="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
        <div class="flex items-center justify-between mb-4">
          <h2 class="text-lg font-semibold text-gray-900">Churn Rate by Release</h2>
          <HelpBubble>
            <p class="mb-2 font-medium text-gray-700">Churn Rate Dashboard</p>
            <p>Lower numbers are better. The trend line shows whether stability is improving across releases.</p>
            <p class="mt-2">Bars show total moves per release. The line shows the percentage of all features ever associated with a release that had their target release changed at least once.</p>
          </HelpBubble>
        </div>
        <v-chart :option="chartOption" autoresize style="height: 350px" />
      </div>
    </div>

    <div v-else class="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
      <div class="flex items-center justify-center h-64 text-gray-500">
        <p>Select releases and refresh data to see churn metrics.</p>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, watch } from 'vue'
import VChart from 'vue-echarts'
import { use } from 'echarts/core'
import { BarChart, LineChart } from 'echarts/charts'
import {
  TooltipComponent,
  LegendComponent,
  GridComponent
} from 'echarts/components'
import { CanvasRenderer } from 'echarts/renderers'
import { computeChurnMetrics } from '../utils/churnCalculator'
import { compareVersions } from '../utils/versionSort'
import MetricCard from './MetricCard.vue'
import HelpBubble from './HelpBubble.vue'

use([BarChart, LineChart, TooltipComponent, LegendComponent, GridComponent, CanvasRenderer])

const props = defineProps({
  changelogs: { type: Object, default: () => ({}) },
  selectedReleases: { type: Array, default: () => [] },
  releases: { type: Array, default: () => [] }
})

const hasData = computed(() => {
  return props.selectedReleases.some(name => props.changelogs[name]?.features?.length > 0)
})

const perReleaseMetrics = computed(() => {
  return [...props.selectedReleases]
    .sort(compareVersions)
    .filter(name => props.changelogs[name]?.features?.length > 0)
    .map(name => ({
      name,
      ...computeChurnMetrics(props.changelogs[name].features, name)
    }))
})

const summaryRelease = ref(null)

// Keep summaryRelease in sync when available releases change
watch(perReleaseMetrics, (val) => {
  if (val.length === 0) {
    summaryRelease.value = null
  } else if (!summaryRelease.value || !val.find(m => m.name === summaryRelease.value)) {
    summaryRelease.value = val[val.length - 1].name
  }
}, { immediate: true })

const metrics = computed(() => {
  if (perReleaseMetrics.value.length === 0) {
    return { name: '', totalMoves: 0, percentMoved: 0, netChurn: 0, highChurnCount: 0 }
  }
  return perReleaseMetrics.value.find(m => m.name === summaryRelease.value)
    || perReleaseMetrics.value[perReleaseMetrics.value.length - 1]
})

const chartOption = computed(() => {
  const categories = perReleaseMetrics.value.map(m => m.name)
  const totalMoves = perReleaseMetrics.value.map(m => m.totalMoves)
  const percentMoved = perReleaseMetrics.value.map(m => m.percentMoved)

  return {
    tooltip: {
      trigger: 'axis',
      axisPointer: { type: 'cross' }
    },
    legend: {
      bottom: 0
    },
    grid: {
      left: 60,
      right: 60,
      top: 40,
      bottom: 80
    },
    xAxis: {
      type: 'category',
      data: categories,
      axisLabel: { rotate: 30 }
    },
    yAxis: [
      {
        type: 'value',
        name: 'Total Moves',
        position: 'left'
      },
      {
        type: 'value',
        name: '% Moved',
        position: 'right',
        axisLabel: { formatter: '{value}%' }
      }
    ],
    series: [
      {
        name: 'Total Moves',
        type: 'bar',
        data: totalMoves,
        itemStyle: { color: '#3b82f6' }
      },
      {
        name: '% Features Moved',
        type: 'line',
        yAxisIndex: 1,
        data: percentMoved,
        smooth: true,
        itemStyle: { color: '#ef4444' },
        lineStyle: { width: 2 }
      }
    ]
  }
})
</script>
