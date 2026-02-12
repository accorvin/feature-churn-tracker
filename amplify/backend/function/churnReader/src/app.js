/**
 * Churn Reader Lambda
 * Reads changelog and release JSON from S3
 */

const express = require('express');
const bodyParser = require('body-parser');
const awsServerlessExpressMiddleware = require('aws-serverless-express/middleware');
const { S3Client, GetObjectCommand, PutObjectCommand } = require('@aws-sdk/client-s3');
const { verifyFirebaseToken } = require('./verifyToken');

const app = express();
app.use(bodyParser.json());
app.use(awsServerlessExpressMiddleware.eventContext());

app.use(function(req, res, next) {
  res.header("Access-Control-Allow-Origin", "*");
  res.header("Access-Control-Allow-Headers", "*");
  res.header("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS");
  next();
});

const s3Client = new S3Client({ region: process.env.AWS_REGION || 'us-east-1' });
const S3_BUCKET = process.env.S3_BUCKET;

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

// GET /changelog/:release
app.get('/changelog/:release', async function(req, res) {
  try {
    const authHeader = req.headers.authorization;
    const verification = await verifyFirebaseToken(authHeader);
    if (!verification.valid) {
      return res.status(401).json({ error: verification.error });
    }

    const { release } = req.params;
    console.log(`Reading changelog for ${release} (user: ${verification.email})`);

    const data = await readFromS3(`changelog-${release}.json`);
    res.json(data);
  } catch (error) {
    console.error('Read changelog error:', error);
    res.status(500).json({ error: error.message });
  }
});

// GET /releases
app.get('/releases', async function(req, res) {
  try {
    const authHeader = req.headers.authorization;
    const verification = await verifyFirebaseToken(authHeader);
    if (!verification.valid) {
      return res.status(401).json({ error: verification.error });
    }

    console.log(`Reading releases (user: ${verification.email})`);
    const data = await readFromS3('releases.json');
    if (!data) return res.json({ releases: [] });
    res.json(data);
  } catch (error) {
    console.error('Read releases error:', error);
    res.status(500).json({ error: error.message });
  }
});

// POST /releases
app.post('/releases', async function(req, res) {
  try {
    const authHeader = req.headers.authorization;
    const verification = await verifyFirebaseToken(authHeader);
    if (!verification.valid) {
      return res.status(401).json({ error: verification.error });
    }

    const { releases } = req.body;
    if (!releases || !Array.isArray(releases)) {
      return res.status(400).json({ error: 'Request must include "releases" array' });
    }

    console.log(`Saving ${releases.length} releases (user: ${verification.email})`);
    await writeToS3('releases.json', { releases });
    res.json({ success: true, releases });
  } catch (error) {
    console.error('Save releases error:', error);
    res.status(500).json({ error: error.message });
  }
});

app.options('/changelog/*', (req, res) => res.status(200).end());
app.options('/releases', (req, res) => res.status(200).end());

app.listen(3000, () => console.log("churnReader started"));

module.exports = app;
