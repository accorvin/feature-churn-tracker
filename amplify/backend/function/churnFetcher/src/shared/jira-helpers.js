/**
 * Jira API helpers for changelog fetching
 */

const JIRA_HOST = 'https://issues.redhat.com';

/**
 * Build JQL for fetching features across multiple releases
 */
function buildChangelogJql(releaseNames) {
  const releaseList = releaseNames.map(r => `"${r}"`).join(', ');
  return `project = RHAISTRAT AND issuetype = Feature AND "Target Version" IN (${releaseList})`;
}

/**
 * Build the fields string for changelog API calls
 */
function buildChangelogFields() {
  return 'summary,status,assignee,customfield_12319940,customfield_12313240';
}

/**
 * Serialize a multi-value Jira field to an array of names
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
    url: `${JIRA_HOST}/browse/${issue.key}`,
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

module.exports = {
  JIRA_HOST,
  buildChangelogJql,
  buildChangelogFields,
  serializeListField,
  extractTargetReleaseChangelog,
  transformFeatureForChangelog,
  getAssociatedReleases
};
