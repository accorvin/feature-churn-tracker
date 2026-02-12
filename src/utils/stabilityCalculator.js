import { deriveChurnEvents } from './churnCalculator'

/**
 * Build a stability curve for a release — a time series of feature count.
 * Each point represents a moment when the count changed (entry or departure).
 *
 * @param {Array<Object>} features - Features array from changelog
 * @param {string} releaseName - The release to build the curve for
 * @returns {Array<{date: string, count: number, events: Array}>}
 */
export function buildStabilityCurve(features, releaseName) {
  if (!features || features.length === 0) return []

  // Collect all churn events across all features for this release
  const allEvents = []
  for (const feature of features) {
    const events = deriveChurnEvents(feature, releaseName, { includeInitialAssignment: true })
    allEvents.push(...events)
  }

  // Sort events by timestamp
  allEvents.sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp))

  // If no events at all, all features are "static" — return single point
  if (allEvents.length === 0) {
    // Count features currently in this release
    const currentCount = features.filter(f =>
      f.currentTargetReleases.includes(releaseName)
    ).length
    return [{ date: new Date().toISOString().split('T')[0], count: currentCount, events: [] }]
  }

  // Walk through events, tracking count
  // Start with features that are in the release but have no entry event
  // (they were set to this release before our tracking window)
  const featuresWithEntry = new Set(
    allEvents.filter(e => e.type === 'entry').map(e => e.featureKey)
  )
  const featuresWithDeparture = new Set(
    allEvents.filter(e => e.type === 'departure').map(e => e.featureKey)
  )

  // Features currently in release with no entry event were there from the start
  let count = 0
  for (const feature of features) {
    if (feature.currentTargetReleases.includes(releaseName) && !featuresWithEntry.has(feature.key)) {
      count++
    }
    // Features that departed but never entered (within our window) were also there from the start
    if (featuresWithDeparture.has(feature.key) && !featuresWithEntry.has(feature.key)) {
      count++
    }
  }

  const curve = []

  // Add initial point before first event
  const firstEventDate = new Date(allEvents[0].timestamp)
  const dayBefore = new Date(firstEventDate)
  dayBefore.setDate(dayBefore.getDate() - 1)
  curve.push({
    date: dayBefore.toISOString().split('T')[0],
    count,
    events: []
  })

  // Group events by date
  const eventsByDate = new Map()
  for (const event of allEvents) {
    const date = event.timestamp.split('T')[0]
    if (!eventsByDate.has(date)) {
      eventsByDate.set(date, [])
    }
    eventsByDate.get(date).push(event)
  }

  // Process each date's events
  for (const [date, dayEvents] of eventsByDate) {
    for (const event of dayEvents) {
      if (event.type === 'entry') count++
      else if (event.type === 'departure') count--
    }
    curve.push({ date, count, events: dayEvents })
  }

  return curve
}
