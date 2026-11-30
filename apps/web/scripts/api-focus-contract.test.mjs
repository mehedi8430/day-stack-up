import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { it, test } from 'node:test';

const baseUrl = process.env.API_BASE_URL;
const apiTest = process.env.API_E2E === '1' && baseUrl ? it : it.skip;
const webRoot = path.resolve(fileURLToPath(new URL('.', import.meta.url)), '..');

test('focus store and global timer no longer import focus server actions', async () => {
  for (const file of [
    'src/stores/focus.store.ts',
    'src/components/global-focus-timer.tsx',
  ]) {
    const source = await readFile(path.join(webRoot, file), 'utf8');
    assert.doesNotMatch(
      source,
      /@\/app\/actions\/focus\.actions/,
      `${file} still imports focus actions`,
    );
  }
});

test('focus store calls every browser API focus mutation', async () => {
  const source = await readFile(
    path.join(webRoot, 'src/stores/focus.store.ts'),
    'utf8',
  );
  for (const method of [
    'startSession',
    'startPomodoro',
    'advancePomodoro',
    'takePomodoroBreak',
    'stopPomodoro',
    'pause',
    'resume',
    'finish',
    'heartbeat',
  ]) {
    assert.match(
      source,
      new RegExp(`browserApi\\.focus\\.${method}\\(`),
      `focus store is missing browserApi.focus.${method}`,
    );
  }
});

apiTest('GET /focus/active requires a bearer token', async () => {
  const response = await fetch(`${baseUrl}/focus/active`);
  assert.equal(response.status, 401);
});

apiTest('GET /focus/active returns the client result shape', async (context) => {
  const token = process.env.API_TEST_ACCESS_TOKEN;
  if (!token) {
    context.skip('set API_TEST_ACCESS_TOKEN to run authenticated contract checks');
    return;
  }

  const response = await fetch(`${baseUrl}/focus/active`, {
    headers: { authorization: `Bearer ${token}` },
  });
  assert.equal(response.status, 200);
  const { data: body } = await response.json();
  assert.deepEqual(Object.keys(body).sort(), ['session']);
  if (body.session !== null) {
    assert.equal(typeof body.session.id, 'string');
    assert.equal(typeof body.session.taskId, 'string');
    assert.equal(typeof body.session.status, 'string');
  }
});

apiTest('POST /focus/sessions/:id/pomodoro/start rejects invalid durations', async (context) => {
  const token = process.env.API_TEST_ACCESS_TOKEN;
  if (!token) {
    context.skip('set API_TEST_ACCESS_TOKEN to run authenticated contract checks');
    return;
  }

  const response = await fetch(
    `${baseUrl}/focus/sessions/session-1/pomodoro/start`,
    {
      method: 'POST',
      headers: {
        authorization: `Bearer ${token}`,
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        focusMinutes: 0,
        shortBreakMinutes: 5,
        longBreakMinutes: 15,
      }),
    },
  );

  assert.equal(response.status, 400);
  const body = await response.json();
  assert.match(JSON.stringify(body), /Invalid Pomodoro durations/);
});
