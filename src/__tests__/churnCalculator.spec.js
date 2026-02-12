import { describe, it, expect } from 'vitest'
import { deriveChurnEvents, countMoves, computeChurnMetrics } from '../utils/churnCalculator'

const makeFeature = (key, releaseHistory, currentTargetReleases = ['rhoai-3.5']) => ({
  key,
  summary: `Feature ${key}`,
  currentTargetReleases,
  status: 'In Progress',
  assignee: 'Test User',
  team: 'Platform',
  url: `https://issues.redhat.com/browse/${key}`,
  releaseHistory
})

describe('deriveChurnEvents', () => {
  it('returns empty array for feature with no history', () => {
    const feature = makeFeature('TEST-1', [])
    const events = deriveChurnEvents(feature, 'rhoai-3.5')
    expect(events).toEqual([])
  })

  it('excludes initial assignment (from null) by default', () => {
    const feature = makeFeature('TEST-1', [
      { timestamp: '2024-11-01T10:00:00Z', from: null, to: ['rhoai-3.5'], author: 'John' }
    ])
    const events = deriveChurnEvents(feature, 'rhoai-3.5')
    expect(events).toHaveLength(0)
  })

  it('includes initial assignment when includeInitialAssignment is true', () => {
    const feature = makeFeature('TEST-1', [
      { timestamp: '2024-11-01T10:00:00Z', from: null, to: ['rhoai-3.5'], author: 'John' }
    ])
    const events = deriveChurnEvents(feature, 'rhoai-3.5', { includeInitialAssignment: true })
    expect(events).toHaveLength(1)
    expect(events[0].type).toBe('entry')
    expect(events[0].featureKey).toBe('TEST-1')
  })

  it('detects entry when moved from another release', () => {
    const feature = makeFeature('TEST-1', [
      { timestamp: '2024-11-01T10:00:00Z', from: ['rhoai-3.4'], to: ['rhoai-3.5'], author: 'John' }
    ])
    const events = deriveChurnEvents(feature, 'rhoai-3.5')
    expect(events).toHaveLength(1)
    expect(events[0].type).toBe('entry')
  })

  it('detects departure event (moved out of release)', () => {
    const feature = makeFeature('TEST-1', [
      { timestamp: '2024-11-01T10:00:00Z', from: ['rhoai-3.5'], to: ['rhoai-3.6'], author: 'John' }
    ], ['rhoai-3.6'])
    const events = deriveChurnEvents(feature, 'rhoai-3.5')
    expect(events).toHaveLength(1)
    expect(events[0].type).toBe('departure')
  })

  it('only counts departure for bounce starting from null', () => {
    const feature = makeFeature('TEST-1', [
      { timestamp: '2024-11-01T10:00:00Z', from: null, to: ['rhoai-3.5'], author: 'John' },
      { timestamp: '2024-12-01T10:00:00Z', from: ['rhoai-3.5'], to: ['rhoai-3.6'], author: 'Jane' }
    ], ['rhoai-3.6'])
    const events = deriveChurnEvents(feature, 'rhoai-3.5')
    expect(events).toHaveLength(1)
    expect(events[0].type).toBe('departure')
  })

  it('detects both entry and departure for move between releases', () => {
    const feature = makeFeature('TEST-1', [
      { timestamp: '2024-11-01T10:00:00Z', from: ['rhoai-3.4'], to: ['rhoai-3.5'], author: 'John' },
      { timestamp: '2024-12-01T10:00:00Z', from: ['rhoai-3.5'], to: ['rhoai-3.6'], author: 'Jane' }
    ], ['rhoai-3.6'])
    const events = deriveChurnEvents(feature, 'rhoai-3.5')
    expect(events).toHaveLength(2)
    expect(events[0].type).toBe('entry')
    expect(events[1].type).toBe('departure')
  })

  it('ignores changes to unrelated releases', () => {
    const feature = makeFeature('TEST-1', [
      { timestamp: '2024-11-01T10:00:00Z', from: ['rhoai-3.3'], to: ['rhoai-3.4'], author: 'John' }
    ])
    const events = deriveChurnEvents(feature, 'rhoai-3.5')
    expect(events).toEqual([])
  })
})

describe('countMoves', () => {
  it('returns 0 for no history', () => {
    expect(countMoves(makeFeature('TEST-1', []))).toBe(0)
  })

  it('excludes initial assignment (from null)', () => {
    const feature = makeFeature('TEST-1', [
      { timestamp: '2024-11-01T10:00:00Z', from: null, to: ['rhoai-3.5'], author: 'A' }
    ])
    expect(countMoves(feature)).toBe(0)
  })

  it('counts moves between releases', () => {
    const feature = makeFeature('TEST-1', [
      { timestamp: '2024-11-01T10:00:00Z', from: null, to: ['rhoai-3.4'], author: 'A' },
      { timestamp: '2024-12-01T10:00:00Z', from: ['rhoai-3.4'], to: ['rhoai-3.5'], author: 'B' }
    ])
    expect(countMoves(feature)).toBe(1)
  })

  it('counts multiple moves', () => {
    const feature = makeFeature('TEST-1', [
      { timestamp: '2024-10-01T10:00:00Z', from: null, to: ['rhoai-3.3'], author: 'A' },
      { timestamp: '2024-11-01T10:00:00Z', from: ['rhoai-3.3'], to: ['rhoai-3.4'], author: 'B' },
      { timestamp: '2024-12-01T10:00:00Z', from: ['rhoai-3.4'], to: ['rhoai-3.5'], author: 'C' }
    ])
    expect(countMoves(feature)).toBe(2)
  })
})

describe('computeChurnMetrics', () => {
  it('returns zeros for empty features array', () => {
    const metrics = computeChurnMetrics([], 'rhoai-3.5')
    expect(metrics.totalMoves).toBe(0)
    expect(metrics.percentMoved).toBe(0)
    expect(metrics.netChurn).toBe(0)
    expect(metrics.highChurnCount).toBe(0)
  })

  it('does not count initial assignments as moves', () => {
    const features = [
      makeFeature('TEST-1', [
        { timestamp: '2024-11-01T10:00:00Z', from: null, to: ['rhoai-3.5'], author: 'John' }
      ]),
      makeFeature('TEST-2', [
        { timestamp: '2024-11-15T10:00:00Z', from: null, to: ['rhoai-3.5'], author: 'Bob' }
      ])
    ]
    const metrics = computeChurnMetrics(features, 'rhoai-3.5')
    expect(metrics.totalMoves).toBe(0)
    expect(metrics.percentMoved).toBe(0)
  })

  it('counts moves between releases as churn', () => {
    const features = [
      makeFeature('TEST-1', [
        { timestamp: '2024-11-01T10:00:00Z', from: ['rhoai-3.4'], to: ['rhoai-3.5'], author: 'John' },
        { timestamp: '2024-12-01T10:00:00Z', from: ['rhoai-3.5'], to: ['rhoai-3.6'], author: 'Jane' }
      ]),
      makeFeature('TEST-2', [
        { timestamp: '2024-11-15T10:00:00Z', from: ['rhoai-3.4'], to: ['rhoai-3.5'], author: 'Bob' }
      ])
    ]
    const metrics = computeChurnMetrics(features, 'rhoai-3.5')
    expect(metrics.totalMoves).toBe(3)
  })

  it('calculates percent moved correctly (excluding initial assignments)', () => {
    const features = [
      makeFeature('TEST-1', [
        { timestamp: '2024-11-01T10:00:00Z', from: ['rhoai-3.4'], to: ['rhoai-3.5'], author: 'John' }
      ]),
      makeFeature('TEST-2', [
        { timestamp: '2024-11-01T10:00:00Z', from: null, to: ['rhoai-3.5'], author: 'A' }
      ]),
      makeFeature('TEST-3', [])
    ]
    const metrics = computeChurnMetrics(features, 'rhoai-3.5')
    expect(metrics.percentMoved).toBe(33) // only TEST-1 counts as moved
  })

  it('counts high churn features (3+ moves)', () => {
    const features = [
      makeFeature('TEST-1', [
        { timestamp: '2024-10-01T10:00:00Z', from: ['rhoai-3.4'], to: ['rhoai-3.5'], author: 'A' },
        { timestamp: '2024-11-01T10:00:00Z', from: ['rhoai-3.5'], to: ['rhoai-3.4'], author: 'B' },
        { timestamp: '2024-12-01T10:00:00Z', from: ['rhoai-3.4'], to: ['rhoai-3.5'], author: 'C' }
      ]),
      makeFeature('TEST-2', [
        { timestamp: '2024-11-01T10:00:00Z', from: null, to: ['rhoai-3.5'], author: 'A' }
      ])
    ]
    const metrics = computeChurnMetrics(features, 'rhoai-3.5')
    expect(metrics.highChurnCount).toBe(1)
  })

  it('calculates net churn (entries minus departures)', () => {
    const features = [
      makeFeature('TEST-1', [
        { timestamp: '2024-11-01T10:00:00Z', from: ['rhoai-3.4'], to: ['rhoai-3.5'], author: 'A' }
      ]),
      makeFeature('TEST-2', [
        { timestamp: '2024-11-01T10:00:00Z', from: ['rhoai-3.4'], to: ['rhoai-3.5'], author: 'A' }
      ]),
      makeFeature('TEST-3', [
        { timestamp: '2024-12-01T10:00:00Z', from: ['rhoai-3.5'], to: ['rhoai-3.6'], author: 'B' }
      ], ['rhoai-3.6'])
    ]
    const metrics = computeChurnMetrics(features, 'rhoai-3.5')
    expect(metrics.netChurn).toBe(1) // 2 entries - 1 departure
  })
})
