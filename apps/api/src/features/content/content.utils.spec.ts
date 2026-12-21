import {
  decodeContentCursor,
  encodeContentCursor,
  getDateKeyInTimeZone,
  getSaturdayWeekStart,
  normalizeContentName,
} from './content.utils.js';

describe('content utilities', () => {
  it('uses the requested time zone when resolving the local date', () => {
    expect(
      getDateKeyInTimeZone(
        new Date('2026-12-19T00:30:00.000Z'),
        'America/Los_Angeles',
      ),
    ).toBe('2026-12-18');
  });

  it('anchors the weekly goal to the current Saturday', () => {
    expect(getSaturdayWeekStart('2026-12-21').toISOString()).toBe(
      '2026-12-19T00:00:00.000Z',
    );
    expect(getSaturdayWeekStart('2026-12-19').toISOString()).toBe(
      '2026-12-19T00:00:00.000Z',
    );
  });

  it('normalizes names after trimming and Unicode compatibility normalization', () => {
    expect(normalizeContentName('  Ｃontent  ')).toBe('content');
  });

  it('round trips a deterministic list cursor and rejects malformed cursors', () => {
    const cursor = {
      id: '550e8400-e29b-41d4-a716-446655440000',
      updatedAt: new Date('2026-12-20T12:30:00.000Z'),
    };

    expect(decodeContentCursor(encodeContentCursor(cursor))).toEqual(cursor);
    expect(decodeContentCursor('not-a-cursor')).toBeNull();
  });
});
