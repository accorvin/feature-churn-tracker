/**
 * Parse a RHOAI version string into a sortable tuple.
 * rhoai-3.3     → [3, 3, Infinity]  (GA sorts after all EAs)
 * rhoai-3.4.ea1 → [3, 4, 1]
 *
 * @param {string} version
 * @returns {number[]|null} [major, minor, ea] or null if unparseable
 */
export function parseVersion(version) {
  if (!version) return null

  const match = version.match(/^rhoai-(\d+)\.(\d+)(?:\.ea(\d+))?$/i)
  if (!match) return null

  const major = parseInt(match[1], 10)
  const minor = parseInt(match[2], 10)
  const ea = match[3] ? parseInt(match[3], 10) : Infinity

  return [major, minor, ea]
}

/**
 * Compare two version strings.
 * @returns negative if a < b, 0 if equal, positive if a > b
 */
export function compareVersions(a, b) {
  const pa = parseVersion(a)
  const pb = parseVersion(b)

  if (!pa && !pb) return a < b ? -1 : a > b ? 1 : 0
  if (!pa) return 1
  if (!pb) return -1

  for (let i = 0; i < 3; i++) {
    if (pa[i] < pb[i]) return -1
    if (pa[i] > pb[i]) return 1
  }

  return 0
}

/**
 * Sort an array of version strings in ascending order.
 * Returns a new array (does not mutate input).
 */
export function sortVersions(versions) {
  return [...versions].sort(compareVersions)
}
