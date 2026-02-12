<template>
  <div class="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
    <div class="flex items-center justify-between mb-4">
      <h2 class="text-lg font-semibold text-gray-900">Release Stability</h2>
      <div class="flex items-center gap-3">
        <div class="flex items-center gap-2">
          <label class="text-sm text-gray-600">Align by:</label>
          <select
            v-model="alignmentMode"
            class="text-sm border border-gray-300 rounded px-2 py-1"
          >
            <option value="calendar">Calendar Date</option>
            <option value="relative">Weeks Before Release</option>
          </select>
        </div>
        <HelpBubble>
          <p class="mb-2 font-medium text-gray-700">Release Stability Chart</p>
          <p>A flat line approaching the release date means stable scope. Steep drops or spikes indicate features being moved in or out.</p>
          <p class="mt-2">Each line shows the feature count for a release over time. Hover over points to see what changed.</p>
        </HelpBubble>
      </div>
    </div>

    <div v-if="hasData">
      <v-chart :option="chartOption" autoresize style="height: 400px" />
    </div>
    <div v-else class="flex items-center justify-center h-64 text-gray-500">
      <p>Select releases and refresh data to see the stability chart.</p>
    </div>
  </div>
</template>

<script setup>
import { ref, computed } from 'vue'
import VChart from 'vue-echarts'
import { use } from 'echarts/core'
import { LineChart } from 'echarts/charts'
import {
  TitleComponent,
  TooltipComponent,
  LegendComponent,
  GridComponent,
  MarkLineComponent,
  MarkPointComponent
} from 'echarts/components'
import { CanvasRenderer } from 'echarts/renderers'
import { buildStabilityCurve } from '../utils/stabilityCalculator'
import { compareVersions } from '../utils/versionSort'
import HelpBubble from './HelpBubble.vue'

use([LineChart, TitleComponent, TooltipComponent, LegendComponent, GridComponent, MarkLineComponent, MarkPointComponent, CanvasRenderer])

const props = defineProps({
  changelogs: { type: Object, default: () => ({}) },
  selectedReleases: { type: Array, default: () => [] },
  releases: { type: Array, default: () => [] }
})

const alignmentMode = ref('relative')

const colors = ['#3b82f6', '#ef4444', '#10b981', '#f59e0b', '#8b5cf6', '#ec4899', '#06b6d4']

const hasData = computed(() => {
  return props.selectedReleases.some(name => props.changelogs[name]?.features?.length > 0)
})

const chartOption = computed(() => {
  const series = []
  const markLines = []

  const sortedReleases = [...props.selectedReleases].sort(compareVersions)
  sortedReleases.forEach((releaseName, idx) => {
    const changelog = props.changelogs[releaseName]
    if (!changelog?.features?.length) return

    const releaseInfo = props.releases.find(r => r.name === releaseName)
    const releaseDate = releaseInfo?.releaseDate ? new Date(releaseInfo.releaseDate) : null

    const curve = buildStabilityCurve(changelog.features, releaseName)

    let data
    if (alignmentMode.value === 'relative' && releaseDate) {
      data = curve.map(point => {
        const weeksBefore = (releaseDate - new Date(point.date)) / (7 * 24 * 60 * 60 * 1000)
        return [Math.round(weeksBefore * 10) / 10, point.count]
      })
    } else {
      data = curve.map(point => [point.date, point.count])
    }

    const seriesItem = {
      name: releaseName,
      type: 'line',
      data,
      smooth: true,
      symbol: 'circle',
      symbolSize: 6,
      lineStyle: { width: 2 },
      itemStyle: { color: colors[idx % colors.length] }
    }

    if (releaseDate && alignmentMode.value === 'calendar') {
      seriesItem.markLine = {
        silent: true,
        symbol: 'none',
        lineStyle: { type: 'dashed', color: colors[idx % colors.length], opacity: 0.5 },
        data: [{ xAxis: releaseDate.toISOString().split('T')[0], label: { formatter: releaseName, position: 'insideStartTop' } }]
      }
    }

    series.push(seriesItem)
  })

  const xAxisConfig = alignmentMode.value === 'relative'
    ? { type: 'value', name: 'Weeks Before Release', inverse: true }
    : { type: 'time' }

  return {
    tooltip: {
      trigger: 'axis',
      formatter: function(params) {
        if (!Array.isArray(params)) params = [params]
        let html = `<div style="font-size:12px">`
        if (alignmentMode.value === 'relative') {
          html += `<div style="margin-bottom:4px;font-weight:bold">${params[0].value[0]} weeks before release</div>`
        } else {
          const date = new Date(params[0].value[0])
          html += `<div style="margin-bottom:4px;font-weight:bold">${date.toLocaleDateString()}</div>`
        }
        params.forEach(p => {
          html += `<div>${p.marker} ${p.seriesName}: <b>${p.value[1]} features</b></div>`
        })
        html += `</div>`
        return html
      }
    },
    legend: {
      bottom: 0,
      type: 'scroll'
    },
    grid: {
      left: 50,
      right: 30,
      top: 40,
      bottom: 40
    },
    xAxis: xAxisConfig,
    yAxis: {
      type: 'value',
      name: 'Features',
      minInterval: 1
    },
    series
  }
})
</script>
