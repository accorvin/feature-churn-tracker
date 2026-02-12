import { describe, it, expect } from 'vitest'
import { parseVersion, compareVersions, sortVersions } from '../utils/versionSort'

describe('parseVersion', () => {
  it('parses GA version', () => {
    expect(parseVersion('rhoai-3.3')).toEqual([3, 3, Infinity])
  })

  it('parses EA version', () => {
    expect(parseVersion('rhoai-3.4.ea1')).toEqual([3, 4, 1])
  })

  it('parses EA2 version', () => {
    expect(parseVersion('rhoai-3.5.ea2')).toEqual([3, 5, 2])
  })

  it('parses uppercase EA version', () => {
    expect(parseVersion('rhoai-3.4.EA1')).toEqual([3, 4, 1])
  })

  it('parses mixed case EA version', () => {
    expect(parseVersion('rhoai-3.4.Ea2')).toEqual([3, 4, 2])
  })

  it('returns null for unrecognized format', () => {
    expect(parseVersion('not-a-version')).toBeNull()
  })

  it('returns null for empty string', () => {
    expect(parseVersion('')).toBeNull()
  })
})

describe('compareVersions', () => {
  it('GA of same minor sorts after EA', () => {
    expect(compareVersions('rhoai-3.4', 'rhoai-3.4.ea1')).toBeGreaterThan(0)
  })

  it('EA1 sorts before EA2', () => {
    expect(compareVersions('rhoai-3.4.ea1', 'rhoai-3.4.ea2')).toBeLessThan(0)
  })

  it('lower minor sorts before higher minor', () => {
    expect(compareVersions('rhoai-3.3', 'rhoai-3.4')).toBeLessThan(0)
  })

  it('lower major sorts before higher major', () => {
    expect(compareVersions('rhoai-2.5', 'rhoai-3.3')).toBeLessThan(0)
  })

  it('equal versions return 0', () => {
    expect(compareVersions('rhoai-3.3', 'rhoai-3.3')).toBe(0)
  })

  it('handles non-parseable versions by falling back to string compare', () => {
    expect(compareVersions('abc', 'def')).toBeLessThan(0)
  })
})

describe('sortVersions', () => {
  it('sorts versions in correct order', () => {
    const input = ['rhoai-3.5', 'rhoai-3.3', 'rhoai-3.4.ea1', 'rhoai-3.4.ea2', 'rhoai-3.4', 'rhoai-3.5.ea1']
    const expected = ['rhoai-3.3', 'rhoai-3.4.ea1', 'rhoai-3.4.ea2', 'rhoai-3.4', 'rhoai-3.5.ea1', 'rhoai-3.5']
    expect(sortVersions(input)).toEqual(expected)
  })

  it('handles empty array', () => {
    expect(sortVersions([])).toEqual([])
  })

  it('handles single element', () => {
    expect(sortVersions(['rhoai-3.3'])).toEqual(['rhoai-3.3'])
  })

  it('does not mutate input', () => {
    const input = ['rhoai-3.5', 'rhoai-3.3']
    sortVersions(input)
    expect(input).toEqual(['rhoai-3.5', 'rhoai-3.3'])
  })

  it('sorts uppercase EA versions correctly', () => {
    const input = ['rhoai-3.2', 'rhoai-3.4.EA2', 'rhoai-3.4.EA1', 'rhoai-3.3']
    const expected = ['rhoai-3.2', 'rhoai-3.3', 'rhoai-3.4.EA1', 'rhoai-3.4.EA2']
    expect(sortVersions(input)).toEqual(expected)
  })
})
