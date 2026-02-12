const awsServerlessExpress = require('aws-serverless-express');
const app = require('./app');

const server = awsServerlessExpress.createServer(app);

async function handleScheduledRefresh(event) {
  const { readFromS3, refreshAllReleases } = require('./app');

  try {
    const isManual = event.source === 'manual-refresh';
    console.log(`${isManual ? 'Manual' : 'Scheduled'} refresh triggered`);

    let releases;
    if (isManual && event.releases) {
      releases = event.releases;
    } else {
      try {
        const data = await readFromS3('releases.json');
        releases = data.releases;
      } catch (error) {
        console.log('No releases.json found, skipping refresh');
        return { statusCode: 200, body: JSON.stringify({ message: 'No releases to refresh' }) };
      }
    }

    if (!releases || !Array.isArray(releases) || releases.length === 0) {
      return { statusCode: 200, body: JSON.stringify({ message: 'No releases to refresh' }) };
    }

    const result = await refreshAllReleases(releases);
    console.log(`Refresh completed: ${result.totalCount} issues`);
    return { statusCode: 200, body: JSON.stringify(result) };
  } catch (error) {
    console.error('Refresh error:', error);
    return { statusCode: 500, body: JSON.stringify({ error: error.message }) };
  }
}

exports.handler = async (event, context) => {
  console.log(`EVENT: ${JSON.stringify(event)}`);

  if (event.source === 'aws.events' || event.source === 'manual-refresh') {
    return await handleScheduledRefresh(event);
  }

  return awsServerlessExpress.proxy(server, event, context, 'PROMISE').promise;
};
