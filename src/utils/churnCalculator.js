/**
 * Derive churn events for a feature relative to a specific release.
 * An "entry" occurs when the release appears in the `to` field.
 * A "departure" occurs when the release appears in the `from` field.
 *
 * By default, initial assignments (from null/unset to a release) are excluded
 * since they represent normal planning, not churn. Pass includeInitialAssignment: true
 * to include them (e.g. for scope tracking in the stability curve).
 *
 * @param {Object} feature - Feature object with releaseHistory
 * @param {string} releaseName - The release to track events for
 * @param {Object} [options]
 * @param {boolean} [options.includeInitialAssignment=false] - Count from-null as an entry
 * @returns {Array<{type: string, timestamp: string, featureKey: string, author: string}>}
 */
export function deriveChurnEvents(feature, releaseName, { includeInitialAssignment = false } = {}) {
  const events = []

  for (const entry of feature.releaseHistory) {
    const toContains = entry.to && entry.to.includes(releaseName)
    const fromContains = entry.from && entry.from.includes(releaseName)

    if (toContains && !fromContains) {
      // Skip initial assignments (from null → release) unless explicitly included
      if (!includeInitialAssignment && !entry.from) {
        continue
      }
      events.push({
        type: 'entry',
        timestamp: entry.timestamp,
        featureKey: feature.key,
        featureSummary: feature.summary,
        author: entry.author
      })
    } else if (fromContains && !toContains) {
      events.push({
        type: 'departure',
        timestamp: entry.timestamp,
        featureKey: feature.key,
        featureSummary: feature.summary,
        author: entry.author
      })
    }
  }

  return events
}

/**
 * Count the number of actual churn moves for a feature (excluding initial assignments).
 * Counts changelog entries where the feature moved between releases,
 * not when it was first assigned from no release.
 *
 * @param {Object} feature - Feature object with releaseHistory
 * @returns {number}
 */
export function countMoves(feature) {
  return feature.releaseHistory.filter(entry => entry.from != null).length
}

/**
 * Compute aggregate churn metrics for a set of features relative to a release.
 *
 * @param {Array<Object>} features - Features array from changelog
 * @param {string} releaseName - The release to compute metrics for
 * @returns {{totalMoves: number, percentMoved: number, netChurn: number, highChurnCount: number}}
 */
export function computeChurnMetrics(features, releaseName) {
  if (!features || features.length === 0) {
    return { totalMoves: 0, percentMoved: 0, netChurn: 0, highChurnCount: 0 }
  }

  let totalMoves = 0
  let movedCount = 0
  let entries = 0
  let departures = 0
  let highChurnCount = 0

  for (const feature of features) {
    const events = deriveChurnEvents(feature, releaseName)

    if (events.length > 0) {
      movedCount++
      totalMoves += events.length
    }

    if (events.length >= 3) {
      highChurnCount++
    }

    for (const event of events) {
      if (event.type === 'entry') entries++
      else if (event.type === 'departure') departures++
    }
  }

  const percentMoved = features.length > 0
    ? Math.round((movedCount / features.length) * 100)
    : 0

  return {
    totalMoves,
    percentMoved,
    netChurn: entries - departures,
    highChurnCount
  }
}
