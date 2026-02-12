/**
 * API Service
 * Handles communication with the backend (Express dev server or Lambda)
 * Automatically includes Firebase ID token in requests
 */

import { useAuth } from '../composables/useAuth'

const API_ENDPOINT = import.meta.env.VITE_API_ENDPOINT || '/api'

/**
 * Get Firebase ID token for authentication
 */
async function getAuthToken() {
  const { getIdToken, loading, user } = useAuth()

  // Wait for auth initialization to complete
  if (loading.value) {
    await new Promise((resolve) => {
      const checkLoading = setInterval(() => {
        if (!loading.value) {
          clearInterval(checkLoading)
          resolve()
        }
      }, 50)

      setTimeout(() => {
        clearInterval(checkLoading)
        resolve()
      }, 10000)
    })
  }

  try {
    return await getIdToken()
  } catch (error) {
    console.error('Failed to get auth token:', error)
    throw new Error('Authentication required. Please sign in again.')
  }
}

/**
 * Fetch project versions from Jira
 */
export async function getVersions() {
  try {
    const token = await getAuthToken()
    const response = await fetch(`${API_ENDPOINT}/versions`, {
      headers: { 'Authorization': `Bearer ${token}` }
    })

    if (!response.ok) {
      const errorData = await response.json()
      throw new Error(errorData.error || `HTTP ${response.status}`)
    }

    return await response.json()
  } catch (error) {
    console.error('Get versions error:', error)
    throw error
  }
}

/**
 * Get stored releases with dates and statuses
 */
export async function getReleases() {
  try {
    const token = await getAuthToken()
    const response = await fetch(`${API_ENDPOINT}/releases`, {
      headers: { 'Authorization': `Bearer ${token}` }
    })

    if (!response.ok) {
      const errorData = await response.json()
      throw new Error(errorData.error || `HTTP ${response.status}`)
    }

    return await response.json()
  } catch (error) {
    console.error('Get releases error:', error)
    throw error
  }
}

/**
 * Save releases list (with release dates and statuses)
 */
export async function saveReleases(releases) {
  try {
    const token = await getAuthToken()
    const response = await fetch(`${API_ENDPOINT}/releases`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ releases })
    })

    if (!response.ok) {
      const errorData = await response.json()
      throw new Error(errorData.error || `HTTP ${response.status}`)
    }

    return await response.json()
  } catch (error) {
    console.error('Save releases error:', error)
    throw error
  }
}

/**
 * Get stored changelog for a release
 */
export async function getChangelog(releaseName) {
  try {
    const token = await getAuthToken()
    const response = await fetch(`${API_ENDPOINT}/changelog/${releaseName}`, {
      headers: { 'Authorization': `Bearer ${token}` }
    })

    if (!response.ok) {
      const errorData = await response.json()
      throw new Error(errorData.error || `HTTP ${response.status}`)
    }

    return await response.json()
  } catch (error) {
    console.error(`Get changelog error for ${releaseName}:`, error)
    throw error
  }
}

/**
 * Trigger refresh from Jira — fetches features, transforms, stores
 */
export async function refreshFromJira(releases) {
  try {
    const token = await getAuthToken()
    const response = await fetch(`${API_ENDPOINT}/refresh`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ releases })
    })

    if (!response.ok) {
      const errorData = await response.json()
      throw new Error(errorData.error || `HTTP ${response.status}`)
    }

    return await response.json()
  } catch (error) {
    console.error('Refresh error:', error)
    throw new Error(error.message || 'Failed to refresh data from Jira')
  }
}
