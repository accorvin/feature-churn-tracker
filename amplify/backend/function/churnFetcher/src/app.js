/**
 * Churn Fetcher Lambda
 * Fetches feature changelogs from Jira, transforms, and stores in S3
 */

const express = require('express');
const bodyParser = require('body-parser');
const awsServerlessExpressMiddleware = require('aws-serverless-express/middleware');
const { S3Client, GetObjectCommand, PutObjectCommand } = require('@aws-sdk/client-s3');
const { SSMClient, GetParameterCommand } = require('@aws-sdk/client-ssm');
const https = require('https');
const { verifyFirebaseToken } = require('./verifyToken');
const {
  JIRA_HOST,
  buildChangelogJql,
  buildChangelogFields,
  transformFeatureForChangelog,
  getAssociatedReleases
} = require('./shared/jira-helpers');

const app = express();
app.use(bodyParser.json());
app.use(awsServerlessExpressMiddleware.eventContext());

// Enable CORS
app.use(function(req, res, next) {
  res.header("Access-Control-Allow-Origin", "*");
  res.header("Access-Control-Allow-Headers", "*");
  res.header("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS");
  next();
});

const s3Client = new S3Client({ region: process.env.AWS_REGION || 'us-east-1' });
const ssmClient = new SSMClient({ region: process.env.AWS_REGION || 'us-east-1' });
const S3_BUCKET = process.env.S3_BUCKET;

let cachedJiraToken = null;

async function getJiraToken() {
  if (cachedJiraToken) return cachedJiraToken;

  const paramName = process.env.JIRA_TOKEN_PARAM || '/feature-churn-tracker/dev/jira-token';
  const command = new GetParameterCommand({
    Name: paramName,
    WithDecryption: true
  });

  const response = await ssmClient.send(command);
  cachedJiraToken = response.Parameter.Value;
  return cachedJiraToken;
}

async function streamToString(stream) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    stream.on('data', (chunk) => chunks.push(chunk));
    stream.on('error', reject);
    stream.on('end', () => resolve(Buffer.concat(chunks).toString('utf-8')));
  });
}

async function readFromS3(key) {
  try {
    const command = new GetObjectCommand({ Bucket: S3_BUCKET, Key: key });
    const response = await s3Client.send(command);
    const bodyContents = await streamToString(response.Body);
    return JSON.parse(bodyContents);
  } catch (error) {
    if (error.name === 'NoSuchKey') return null;
    throw error;
  }
}

async function writeToS3(key, data) {
  const command = new PutObjectCommand({
    Bucket: S3_BUCKET,
    Key: key,
    Body: JSON.stringify(data, null, 2),
    ContentType: 'application/json'
  });
  await s3Client.send(command);
}

async function fetchFromJira(path, token) {
  return new Promise((resolve, reject) => {
    const url = new URL(path, JIRA_HOST);
    const options = {
      hostname: url.hostname,
      path: url.pathname + url.search,
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${token}`,
        'Accept': 'application/json'
      }
    };

    const req = https.request(options, (res) => {
      let data = '';
      res.on('data', (chunk) => data += chunk);
      res.on('end', () => {
        if (res.statusCode >= 400) {
          reject(new Error(`Jira API error (${res.statusCode}): ${data}`));
        } else {
          resolve(JSON.parse(data));
        }
      });
    });

    req.on('error', reject);
    req.end();
  });
}

async function fetchPaginated(jql, fields, jiraToken) {
  const issues = [];
  let startAt = 0;
  const maxResults = 100;

  while (true) {
    const params = new URLSearchParams({
      jql,
      startAt: startAt.toString(),
      maxResults: maxResults.toString(),
      fields,
      expand: 'changelog'
    });

    const data = await fetchFromJira(`/rest/api/2/search?${params}`, jiraToken);
    if (!data.issues || data.issues.length === 0) break;
    issues.push(...data.issues);
    if (data.issues.length < maxResults) break;
    startAt += maxResults;
  }

  return issues;
}

async function refreshAllReleases(releases) {
  const jiraToken = await getJiraToken();

  // Include shipped releases that have no cached data yet
  const activeReleases = [];
  for (const r of releases) {
    if (r.status !== 'shipped') {
      activeReleases.push(r);
    } else {
      const existing = await readFromS3(`changelog-${r.name}.json`);
      if (!existing) {
        console.log(`Shipped release ${r.name} has no cached data — will fetch it`);
        activeReleases.push(r);
      }
    }
  }
  const allReleaseNames = releases.map(r => r.name);

  if (activeReleases.length === 0) {
    return { results: [], totalCount: 0, message: 'All releases shipped' };
  }

  console.log(`Refreshing ${activeReleases.length} active releases`);

  const jql = buildChangelogJql(allReleaseNames);
  const fields = buildChangelogFields();

  const rawIssues = await fetchPaginated(jql, fields, jiraToken);
  console.log(`Fetched ${rawIssues.length} features total`);

  const allFeatures = rawIssues.map(transformFeatureForChangelog);

  // Partition into per-release files
  const releaseChangelogMap = {};
  for (const name of allReleaseNames) {
    releaseChangelogMap[name] = [];
  }

  for (const feature of allFeatures) {
    const associated = getAssociatedReleases(feature);
    for (const name of associated) {
      if (releaseChangelogMap[name]) {
        releaseChangelogMap[name].push(feature);
      }
    }
  }

  const results = [];
  const now = new Date().toISOString();

  for (const release of activeReleases) {
    const features = releaseChangelogMap[release.name] || [];
    await writeToS3(`changelog-${release.name}.json`, {
      lastUpdated: now,
      release: release.name,
      features
    });
    console.log(`Saved changelog for ${release.name}: ${features.length} features`);
    results.push({ release: release.name, count: features.length });
  }

  return { results, totalCount: rawIssues.length };
}

// POST /refresh
app.post('/refresh', async function(req, res) {
  try {
    const authHeader = req.headers.authorization;
    const verification = await verifyFirebaseToken(authHeader);
    if (!verification.valid) {
      return res.status(401).json({ error: verification.error });
    }

    const { releases } = req.body;
    if (!releases || !Array.isArray(releases) || releases.length === 0) {
      return res.status(400).json({ error: 'releases array required' });
    }

    console.log(`Refresh from ${verification.email} for ${releases.length} releases`);
    const result = await refreshAllReleases(releases);
    res.json({ success: true, ...result });
  } catch (error) {
    console.error('Refresh error:', error);
    res.status(500).json({ error: error.message });
  }
});

// GET /versions
app.get('/versions', async function(req, res) {
  try {
    const authHeader = req.headers.authorization;
    const verification = await verifyFirebaseToken(authHeader);
    if (!verification.valid) {
      return res.status(401).json({ error: verification.error });
    }

    const jiraToken = await getJiraToken();
    const data = await fetchFromJira('/rest/api/2/project/RHAISTRAT/versions', jiraToken);
    res.json({ versions: data });
  } catch (error) {
    console.error('Versions error:', error);
    res.status(500).json({ error: error.message });
  }
});

app.options('/refresh', (req, res) => res.status(200).end());
app.options('/versions', (req, res) => res.status(200).end());

app.listen(3000, () => console.log("churnFetcher started"));

module.exports = app;
module.exports.readFromS3 = readFromS3;
module.exports.refreshAllReleases = refreshAllReleases;
