import type { Prisma } from '@prisma/client';
import {
  getSessionElapsedSeconds,
  lockFocusSession,
  mergeTaskUpdate,
  syncTrackedTime,
} from './focus-accounting.js';
import {
  getPomodoroBreakPhase,
  getPomodoroRemainingSeconds,
  getTrackedMinuteSync,
} from './focus-timer.js';

function createTx() {
  const tx = {
    $queryRaw: vi.fn(),
    focusSession: {
      findFirst: vi.fn(),
      updateMany: vi.fn(),
    },
  };
  return { tx: tx as unknown as Prisma.TransactionClient, mocks: tx };
}

describe('focus accounting', () => {
  it('clamps Pomodoro work elapsed at the focus deadline', () => {
    const session = {
      status: 'running',
      accumulatedSeconds: 60,
      segmentStartedAt: new Date('2026-11-13T10:00:00.000Z'),
      pomodoroEnabled: true,
      pomodoroPhase: 'focus',
      pomodoroPhaseEndsAt: new Date('2026-11-13T10:25:00.000Z'),
    };

    expect(
      getSessionElapsedSeconds(session, new Date('2026-11-13T10:40:00.000Z')),
    ).toBe(1560);
    expect(
      getSessionElapsedSeconds(session, new Date('2026-11-13T10:10:00.000Z')),
    ).toBe(660);
  });

  it('syncs only whole unreported minutes', () => {
    expect(getTrackedMinuteSync(0, 59)).toEqual({
      minutes: 0,
      reportedSeconds: 0,
    });
    expect(getTrackedMinuteSync(0, 90)).toEqual({
      minutes: 1,
      reportedSeconds: 60,
    });
    expect(getTrackedMinuteSync(60, 119)).toEqual({
      minutes: 0,
      reportedSeconds: 60,
    });
    expect(getTrackedMinuteSync(60, 190)).toEqual({
      minutes: 2,
      reportedSeconds: 180,
    });
  });

  it('uses the existing Pomodoro break and remaining-time rules', () => {
    expect(getPomodoroBreakPhase(1)).toBe('short_break');
    expect(getPomodoroBreakPhase(4)).toBe('long_break');
    expect(getPomodoroBreakPhase(8)).toBe('long_break');
    expect(
      getPomodoroRemainingSeconds(
        '2026-11-13T10:25:00.000Z',
        null,
        Date.parse('2026-11-13T10:20:00.000Z'),
      ),
    ).toBe(300);
    expect(getPomodoroRemainingSeconds(null, 75, Date.now())).toBe(75);
  });

  it('merges task patches by task id', () => {
    const updates = [{ id: 'task-1', durationMinutes: 1 }];

    mergeTaskUpdate(updates, { id: 'task-1', status: 'done' });
    mergeTaskUpdate(updates, { id: 'task-2', durationMinutes: 2 });

    expect(updates).toEqual([
      { id: 'task-1', durationMinutes: 1, status: 'done' },
      { id: 'task-2', durationMinutes: 2 },
    ]);
  });

  it('locks a session with raw SQL scoped by user id', async () => {
    const { tx, mocks } = createTx();
    const row = { id: 'session-1', userId: 'user-1' };
    mocks.$queryRaw.mockResolvedValue([{ id: 'session-1' }]);
    mocks.focusSession.findFirst.mockResolvedValue(row);

    const result = await lockFocusSession(tx, 'session-1', 'user-1');

    const [strings, ...values] = mocks.$queryRaw.mock.calls[0];
    const sql = (strings as string[]).join('');
    expect(sql).toContain('"user_id" =');
    expect(sql).toContain('FOR UPDATE');
    expect(values).toEqual(['session-1', 'user-1']);
    expect(mocks.focusSession.findFirst).toHaveBeenCalledWith({
      where: { id: 'session-1', userId: 'user-1' },
      include: expect.any(Object),
    });
    expect(result).toBe(row);
  });

  it('compare-and-swaps the watermark and increments the task atomically', async () => {
    const { tx, mocks } = createTx();
    mocks.focusSession.updateMany.mockResolvedValue({ count: 1 });
    mocks.$queryRaw.mockResolvedValue([{ duration_minutes: 7 }]);
    const now = new Date('2026-11-21T10:00:00.000Z');

    const result = await syncTrackedTime(
      tx,
      {
        id: 'session-1',
        userId: 'user-1',
        taskId: 'task-1',
        reportedSeconds: 0,
      },
      90,
      now,
    );

    expect(mocks.focusSession.updateMany).toHaveBeenCalledWith({
      where: { id: 'session-1', userId: 'user-1', reportedSeconds: 0 },
      data: { reportedSeconds: 60 },
    });
    const [strings, ...values] = mocks.$queryRaw.mock.calls[0];
    const sql = (strings as string[]).join('');
    expect(sql).toContain('UPDATE "daily_planner_tasks"');
    expect(sql).toContain('"user_id" =');
    expect(values).toEqual([1, now, 'task-1', 'user-1']);
    expect(result).toEqual({
      reportedSeconds: 60,
      taskUpdate: { id: 'task-1', durationMinutes: 7 },
    });
  });

  it('does not apply a stale watermark twice', async () => {
    const { tx, mocks } = createTx();
    mocks.focusSession.updateMany.mockResolvedValue({ count: 0 });
    mocks.focusSession.findFirst.mockResolvedValue({ reportedSeconds: 120 });

    const result = await syncTrackedTime(
      tx,
      {
        id: 'session-1',
        userId: 'user-1',
        taskId: 'task-1',
        reportedSeconds: 0,
      },
      90,
      new Date('2026-11-21T10:00:00.000Z'),
    );

    expect(result).toEqual({ reportedSeconds: 120 });
    expect(mocks.$queryRaw).not.toHaveBeenCalled();
  });
});
