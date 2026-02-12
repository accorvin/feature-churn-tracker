/**
 * Local development server
 * Replaces AWS Lambda + API Gateway + S3 with Express + local JSON files.
 * No Firebase auth required — all routes are open for local dev.
 */

const express = require('express');
const fetch = require('node-fetch');
const { readFromStorage, writeToStorage } = require('./storage');

const app = express();
app.use(express.json());

// CORS
app.use(function(req, res, next) {
  res.header('Access-Control-Allow-Origin', '*');
  res.header('Access-Control-Allow-Headers', '*');
  res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  next();
});

const PORT = process.env.API_PORT || 3001;
const JIRA_TOKEN = process.env.JIRA_TOKEN;
const JIRA_HOST = process.env.JIRA_HOST || 'https://issues.redhat.com';

// ---------------------------------------------------------------------------
// Reader routes
// ---------------------------------------------------------------------------

app.get('/api/versions', async function(req, res) {
  try {
    if (!JIRA_TOKEN) {
      return res.status(500).json({ error: 'JIRA_TOKEN not set' });
    }

    const response = await fetch(`${JIRA_HOST}/rest/api/2/project/RHAISTRAT/versions`, {
      headers: {
        'Authorization': `Bearer ${JIRA_TOKEN}`,
        'Accept': 'application/json'
      }
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Jira API error (${response.status}): ${errorText}`);
    }

    const versions = await response.json();
    res.json({ versions });
  } catch (error) {
    console.error('Versions error:', error.message);
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/releases', function(req, res) {
  const data = readFromStorage('releases.json');
  if (!data) {
    return res.json({ releases: [] });
  }
  res.json(data);
});

app.post('/api/releases', function(req, res) {
  const { releases } = req.body;
  if (!releases || !Array.isArray(releases)) {
    return res.status(400).json({ error: 'Request must include "releases" array' });
  }
  writeToStorage('releases.json', { releases });
  res.json({ success: true, releases });
});

app.get('/api/changelog/:release', function(req, res) {
  const data = readFromStorage(`changelog-${req.params.release}.json`);
  if (!data) {
    return res.json(null);
  }
  res.json(data);
});

// ---------------------------------------------------------------------------
// Jira fetching helpers
// ---------------------------------------------------------------------------

async function fetchPaginated(jql, fields, { expand } = {}) {
  if (!JIRA_TOKEN) {
    throw new Error('JIRA_TOKEN environment variable is not set. Add it to your .env file.');
  }

  const issues = [];
  let startAt = 0;
  const maxResults = 100;

  while (true) {
    const url = new URL(`${JIRA_HOST}/rest/api/2/search`);
    url.searchParams.set('jql', jql);
    url.searchParams.set('startAt', startAt.toString());
    url.searchParams.set('maxResults', maxResults.toString());
    url.searchParams.set('fields', fields);
    if (expand) {
      url.searchParams.set('expand', expand);
    }

    const response = await fetch(url.toString(), {
      headers: {
        'Authorization': `Bearer ${JIRA_TOKEN}`,
        'Accept': 'application/json'
      }
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Jira API error (${response.status}): ${errorText}`);
    }

    const data = await response.json();
    if (!data.issues || data.issues.length === 0) break;
    issues.push(...data.issues);
    if (data.issues.length < maxResults) break;
    startAt += maxResults;
  }

  return issues;
}

/**
 * Extract Target Release changelog entries from a Jira issue's changelog
 */
function extractTargetReleaseChangelog(issue) {
  const history = [];
  if (!issue.changelog || !issue.changelog.histories) return history;

  for (const entry of issue.changelog.histories) {
    for (const item of entry.items) {
      if (item.field === 'Target Version' || item.fieldId === 'customfield_12319940') {
        history.push({
          timestamp: entry.created,
          from: item.fromString ? item.fromString.split(', ') : null,
          to: item.toString ? item.toString.split(', ') : null,
          author: entry.author?.displayName || null
        });
      }
    }
  }

  return history.sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));
}

/**
 * Serialize a multi-value Jira field (like Target Release) to an array of names
 */
function serializeListField(field) {
  if (!field) return [];
  if (Array.isArray(field)) {
    return field.map(v => v.name || v).filter(Boolean);
  }
  if (field.name) return [field.name];
  return [];
}

/**
 * Transform a raw Jira issue into changelog format
 */
function transformFeatureForChangelog(issue) {
  return {
    key: issue.key,
    summary: issue.fields.summary,
    currentTargetReleases: serializeListField(issue.fields.customfield_12319940),
    status: issue.fields.status?.name || null,
    assignee: issue.fields.assignee?.displayName || null,
    team: issue.fields.customfield_12313240?.name || null,
    url: `https://issues.redhat.com/browse/${issue.key}`,
    releaseHistory: extractTargetReleaseChangelog(issue)
  };
}

/**
 * Determine which releases a feature has been associated with
 */
function getAssociatedReleases(feature) {
  const releases = new Set(feature.currentTargetReleases);

  for (const entry of feature.releaseHistory) {
    if (entry.from) entry.from.forEach(r => releases.add(r));
    if (entry.to) entry.to.forEach(r => releases.add(r));
  }

  return releases;
}

// ---------------------------------------------------------------------------
// Refresh route
// ---------------------------------------------------------------------------

app.post('/api/refresh', async function(req, res) {
  try {
    const { releases } = req.body;
    if (!releases || !Array.isArray(releases) || releases.length === 0) {
      return res.status(400).json({
        success: false,
        error: 'Request must include "releases" array with at least one release'
      });
    }

    // Filter to only active releases, but include shipped releases that have no cached data yet
    const activeReleases = releases.filter(r => {
      if (r.status !== 'shipped') return true;
      const existing = readFromStorage(`changelog-${r.name}.json`);
      if (!existing) {
        console.log(`Shipped release ${r.name} has no cached data — will fetch it`);
        return true;
      }
      return false;
    });
    const allReleaseNames = releases.map(r => r.name);

    if (activeReleases.length === 0) {
      return res.json({ success: true, results: [], message: 'All releases are shipped, nothing to refresh.' });
    }

    console.log(`Refreshing ${activeReleases.length} active releases (skipping ${releases.length - activeReleases.length} shipped)`);

    // Build broad JQL covering all in-scope releases
    const releaseList = allReleaseNames.map(r => `"${r}"`).join(', ');
    const jql = `project = RHAISTRAT AND issuetype = Feature AND "Target Version" IN (${releaseList})`;
    const fields = 'summary,status,assignee,customfield_12319940,customfield_12313240';

    console.log(`JQL: ${jql}`);

    const rawIssues = await fetchPaginated(jql, fields, { expand: 'changelog' });
    console.log(`Fetched ${rawIssues.length} features total`);

    // Transform all features
    const allFeatures = rawIssues.map(transformFeatureForChangelog);

    // Partition features into per-release changelog files
    const releaseChangelogMap = {};
    for (const releaseName of allReleaseNames) {
      releaseChangelogMap[releaseName] = [];
    }

    for (const feature of allFeatures) {
      const associatedReleases = getAssociatedReleases(feature);
      for (const releaseName of associatedReleases) {
        if (releaseChangelogMap[releaseName]) {
          releaseChangelogMap[releaseName].push(feature);
        }
      }
    }

    // Save each release changelog (only active ones get updated)
    const results = [];
    const now = new Date().toISOString();

    for (const release of activeReleases) {
      const features = releaseChangelogMap[release.name] || [];
      const output = {
        lastUpdated: now,
        release: release.name,
        features
      };
      writeToStorage(`changelog-${release.name}.json`, output);
      console.log(`Saved changelog for ${release.name}: ${features.length} features`);
      results.push({ release: release.name, count: features.length });
    }

    res.json({ success: true, results, totalCount: rawIssues.length });
  } catch (error) {
    console.error('Refresh error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// CORS preflight
app.options('/api/*', function(req, res) {
  res.status(200).end();
});

// ---------------------------------------------------------------------------
// Start
// ---------------------------------------------------------------------------

app.listen(PORT, function() {
  console.log(`\n  Feature Churn Tracker dev server running at http://localhost:${PORT}`);
  console.log(`  JIRA_TOKEN: ${JIRA_TOKEN ? 'set' : 'NOT SET (refresh will fail)'}`);
  console.log(`  Jira host:  ${JIRA_HOST}\n`);
});
