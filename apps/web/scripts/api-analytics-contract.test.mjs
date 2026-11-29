import assert from 'node:assert/strict';
import { it } from 'node:test';

const enabled = process.env.API_E2E === '1';
const apiTest = enabled ? it : it.skip;
const baseUrl = process.env.API_BASE_URL ?? 'http://localhost:3001/api';

apiTest('GET /analytics/overview requires a bearer token', async () => {
  const response = await fetch(
    `${baseUrl}/analytics/overview?from=2026-11-21&to=2026-11-27`,
  );
  assert.equal(response.status, 401);
});

apiTest('GET /analytics/overview rejects an invalid date', async (context) => {
  const token = process.env.API_TEST_ACCESS_TOKEN;
  if (!token) {
    context.skip('set API_TEST_ACCESS_TOKEN to run authenticated contract checks');
    return;
  }

  const response = await fetch(
    `${baseUrl}/analytics/overview?from=2026-11-21&to=2026-11-31`,
    {
      headers: { authorization: `Bearer ${token}` },
    },
  );

  assert.equal(response.status, 400);
  const body = await response.json();
  assert.match(JSON.stringify(body), /Date must use YYYY-MM-DD/);
});
