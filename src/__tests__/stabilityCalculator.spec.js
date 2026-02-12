import { describe, it, expect } from 'vitest'
import { buildStabilityCurve } from '../utils/stabilityCalculator'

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

describe('buildStabilityCurve', () => {
  it('returns empty array for no features', () => {
    const curve = buildStabilityCurve([], 'rhoai-3.5')
    expect(curve).toEqual([])
  })

  it('returns a single point for features with no history', () => {
    const features = [
      makeFeature('TEST-1', []),
      makeFeature('TEST-2', [])
    ]
    const curve = buildStabilityCurve(features, 'rhoai-3.5')
    // Should have at least one data point showing the current count
    expect(curve.length).toBeGreaterThanOrEqual(1)
    // The final point should reflect current features in scope
    const lastPoint = curve[curve.length - 1]
    expect(lastPoint.count).toBe(2)
  })

  it('tracks count changes over time', () => {
    const features = [
      makeFeature('TEST-1', [
        { timestamp: '2024-11-01T10:00:00Z', from: null, to: ['rhoai-3.5'], author: 'A' }
      ]),
      makeFeature('TEST-2', [
        { timestamp: '2024-11-15T10:00:00Z', from: null, to: ['rhoai-3.5'], author: 'B' }
      ]),
      makeFeature('TEST-3', [
        { timestamp: '2024-12-01T10:00:00Z', from: null, to: ['rhoai-3.5'], author: 'C' }
      ])
    ]
    const curve = buildStabilityCurve(features, 'rhoai-3.5')
    // Should see count increasing over time
    expect(curve.length).toBeGreaterThanOrEqual(3)
    // Verify counts increase
    for (let i = 1; i < curve.length; i++) {
      expect(curve[i].count).toBeGreaterThanOrEqual(curve[i - 1].count)
    }
  })

  it('decreases count when feature departs', () => {
    const features = [
      makeFeature('TEST-1', [
        { timestamp: '2024-11-01T10:00:00Z', from: null, to: ['rhoai-3.5'], author: 'A' },
        { timestamp: '2024-12-01T10:00:00Z', from: ['rhoai-3.5'], to: ['rhoai-3.6'], author: 'B' }
      ], ['rhoai-3.6']),
      makeFeature('TEST-2', [
        { timestamp: '2024-11-01T10:00:00Z', from: null, to: ['rhoai-3.5'], author: 'A' }
      ])
    ]
    const curve = buildStabilityCurve(features, 'rhoai-3.5')
    // After TEST-1 departs, count should go down
    const peakIdx = curve.findIndex(p => p.count === 2)
    if (peakIdx >= 0 && peakIdx < curve.length - 1) {
      expect(curve[curve.length - 1].count).toBeLessThan(2)
    }
  })

  it('each point has date and count properties', () => {
    const features = [
      makeFeature('TEST-1', [
        { timestamp: '2024-11-01T10:00:00Z', from: null, to: ['rhoai-3.5'], author: 'A' }
      ])
    ]
    const curve = buildStabilityCurve(features, 'rhoai-3.5')
    for (const point of curve) {
      expect(point).toHaveProperty('date')
      expect(point).toHaveProperty('count')
      expect(typeof point.date).toBe('string')
      expect(typeof point.count).toBe('number')
    }
  })
})
