import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { it, test } from 'node:test';

const baseUrl = process.env.API_BASE_URL;
const apiTest = process.env.API_E2E === '1' && baseUrl ? it : it.skip;
const webRoot = path.resolve(fileURLToPath(new URL('.', import.meta.url)), '..');

test('planner page and store no longer import planner server actions', async () => {
  for (const file of [
    'src/app/planner/page.tsx',
    'src/stores/planner.store.ts',
  ]) {
    const source = await readFile(path.join(webRoot, file), 'utf8');
    assert.doesNotMatch(
      source,
      /@\/app\/actions\/planner\.actions/,
      `${file} still imports planner actions`,
    );
  }
});

test('planner store rolls back optimistic updates and rethrows browser API errors', async () => {
  const source = await readFile(
    path.join(webRoot, 'src/stores/planner.store.ts'),
    'utf8',
  );
  assert.match(source, /browserApi\.planner\.createTask/);
  assert.match(source, /browserApi\.planner[\s\S]*\.updateTask/);
  assert.match(source, /browserApi\.planner[\s\S]*\.moveTask/);
  assert.match(
    source,
    /catch \(error\)[\s\S]*?throw error/,
    'failed mutations must be rethrown for the UI to handle',
  );
  assert.ok(
    source.split('catch (error)').length - 1 >= 6,
    'create, update, delete, move, and reorder must roll back on failure',
  );
  assert.doesNotMatch(
    source,
    /"error" in result|\.catch\(toErrorResult\)/,
    'the store must rely on thrown API errors, not error result objects',
  );
});

apiTest('GET /planner/tasks requires a bearer token', async () => {
  const response = await fetch(`${baseUrl}/planner/tasks?from=2026-11-21&to=2026-11-27`);
  assert.equal(response.status, 401);
});

apiTest('POST /planner/tasks rejects an invalid start time', async (context) => {
  const token = process.env.API_TEST_ACCESS_TOKEN;
  if (!token) {
    context.skip('set API_TEST_ACCESS_TOKEN to run authenticated contract checks');
    return;
  }

  const response = await fetch(`${baseUrl}/planner/tasks`, {
    method: 'POST',
    headers: {
      authorization: `Bearer ${token}`,
      'content-type': 'application/json',
    },
    body: JSON.stringify({
      title: 'Write tests',
      date: '2026-11-21',
      startTime: '9:30',
      priority: 'high',
    }),
  });

  assert.equal(response.status, 400);
  const body = await response.json();
  assert.match(JSON.stringify(body), /Start time must be a valid time/);
});

apiTest(
  'PATCH /planner/tasks/:id returns the exact duration validation message',
  async (context) => {
    const token = process.env.API_TEST_ACCESS_TOKEN;
    if (!token) {
      context.skip('set API_TEST_ACCESS_TOKEN to run authenticated contract checks');
      return;
    }

    const response = await fetch(`${baseUrl}/planner/tasks/missing-task`, {
      method: 'PATCH',
      headers: {
        authorization: `Bearer ${token}`,
        'content-type': 'application/json',
      },
      body: JSON.stringify({ durationMinutes: 0 }),
    });

    assert.equal(response.status, 400);
    const body = await response.json();
    assert.match(JSON.stringify(body), /Time worked must be a positive whole number of minutes/);
  },
);

apiTest(
  'POST /planner/tasks/:id/move returns a 404 for a missing task',
  async (context) => {
    const token = process.env.API_TEST_ACCESS_TOKEN;
    if (!token) {
      context.skip('set API_TEST_ACCESS_TOKEN to run authenticated contract checks');
      return;
    }

    const missingId = '00000000-0000-4000-8000-000000000000';
    const response = await fetch(`${baseUrl}/planner/tasks/${missingId}/move`, {
      method: 'POST',
      headers: {
        authorization: `Bearer ${token}`,
        'content-type': 'application/json',
      },
      body: JSON.stringify({ date: '2026-11-22' }),
    });

    assert.equal(response.status, 404);
    const body = await response.json();
    assert.equal(body.message, 'Task not found');
  },
);
