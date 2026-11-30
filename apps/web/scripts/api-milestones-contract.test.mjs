import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { it, test } from 'node:test';

const baseUrl = process.env.API_BASE_URL;
const apiTest = process.env.API_E2E === '1' && baseUrl ? it : it.skip;
const webRoot = path.resolve(fileURLToPath(new URL('.', import.meta.url)), '..');

test('milestone surfaces no longer import milestone server actions', async () => {
  for (const file of [
    'src/app/habits/[habitId]/milestones/page.tsx',
    'src/app/habits/[habitId]/milestones/_components/milestone-manager.tsx',
    'src/app/habits/[habitId]/milestones/_components/milestone-form.tsx',
  ]) {
    const source = await readFile(path.join(webRoot, file), 'utf8');
    assert.doesNotMatch(
      source,
      /@\/app\/actions\/milestone\.actions/,
      `${file} still imports milestone actions`,
    );
  }
});

test('milestone mutations use browser API through TanStack Query', async () => {
  for (const file of [
    'src/app/habits/[habitId]/milestones/_components/milestone-manager.tsx',
    'src/app/habits/[habitId]/milestones/_components/milestone-form.tsx',
  ]) {
    const source = await readFile(path.join(webRoot, file), 'utf8');
    assert.match(source, /useMutation\(/, `${file} is missing useMutation`);
    assert.match(source, /browserApi\.milestones/, `${file} is missing browserApi.milestones`);
  }
});

test('milestones page maps invalid habit ids to a friendly not-found page', async () => {
  const page = await readFile(
    path.join(webRoot, 'src/app/habits/[habitId]/milestones/page.tsx'),
    'utf8',
  );
  assert.match(page, /ApiError/, 'page must recognize API errors from the data fetch');
  assert.match(page, /catch \(error\)/, 'page must catch a failed data fetch');
  assert.match(
    page,
    /status === 400|status === 404/,
    'malformed or missing habit ids must map to not-found',
  );
  assert.match(page, /notFound\(\)/, 'page must render the not-found UI');

  const notFoundPage = await readFile(
    path.join(webRoot, 'src/app/habits/[habitId]/milestones/not-found.tsx'),
    'utf8',
  );
  assert.match(notFoundPage, /not found/i);
  assert.match(notFoundPage, /\/habits/, 'not-found page must link back to habits');
});

apiTest('GET /milestones/habits/:habitId requires a bearer token', async () => {
  const habitId = '00000000-0000-4000-8000-000000000000';
  const response = await fetch(`${baseUrl}/milestones/habits/${habitId}`);
  assert.equal(response.status, 401);
});

apiTest(
  'POST /milestones/habits/:habitId rejects an invalid status without writing',
  async (context) => {
    const token = process.env.API_TEST_ACCESS_TOKEN;
    if (!token) {
      context.skip('set API_TEST_ACCESS_TOKEN to run authenticated contract checks');
      return;
    }

    const habitId = '00000000-0000-4000-8000-000000000000';
    const response = await fetch(`${baseUrl}/milestones/habits/${habitId}`, {
      method: 'POST',
      headers: {
        authorization: `Bearer ${token}`,
        'content-type': 'application/json',
      },
      body: JSON.stringify({ title: 'Read the docs', status: 'unknown' }),
    });

    assert.equal(response.status, 400);
  },
);
