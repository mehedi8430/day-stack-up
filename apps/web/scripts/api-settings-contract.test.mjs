import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { it, test } from 'node:test';

const baseUrl = process.env.API_BASE_URL;
const apiTest = process.env.API_E2E === '1' && baseUrl ? it : it.skip;
const webRoot = path.resolve(fileURLToPath(new URL('.', import.meta.url)), '..');

test('settings page and form no longer import settings server actions', async () => {
  for (const file of [
    'src/app/settings/page.tsx',
    'src/app/settings/_components/settings-form.tsx',
  ]) {
    const source = await readFile(path.join(webRoot, file), 'utf8');
    assert.doesNotMatch(
      source,
      /@\/app\/actions\/settings\.actions/,
      `${file} still imports settings actions`,
    );
  }
});

test('settings form saves work goals with a TanStack Query mutation', async () => {
  const source = await readFile(
    path.join(webRoot, 'src/app/settings/_components/settings-form.tsx'),
    'utf8',
  );
  assert.match(source, /useMutation\(/);
  assert.match(source, /browserApi\.settings\.saveWorkGoals/);
});

apiTest('GET /settings/work-goals requires a bearer token', async () => {
  const response = await fetch(`${baseUrl}/settings/work-goals`);
  assert.equal(response.status, 401);
});

apiTest('PUT /settings/work-goals rejects a non-quarter-hour target', async (context) => {
  const token = process.env.API_TEST_ACCESS_TOKEN;
  if (!token) {
    context.skip('set API_TEST_ACCESS_TOKEN to run authenticated contract checks');
    return;
  }

  const response = await fetch(`${baseUrl}/settings/work-goals`, {
    method: 'PUT',
    headers: {
      authorization: `Bearer ${token}`,
      'content-type': 'application/json',
    },
    body: JSON.stringify({ dailyTargetMinutes: 20, workdaysPerWeek: 5 }),
  });

  assert.equal(response.status, 400);
  const body = await response.json();
  assert.match(
    JSON.stringify(body),
    /Set a daily target from 15 minutes to 24 hours in 15-minute increments/,
  );
});
