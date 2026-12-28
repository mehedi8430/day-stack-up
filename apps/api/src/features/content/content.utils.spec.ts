import {
  decodeContentIdeaCursor,
  decodeContentCursor,
  encodeContentIdeaCursor,
  encodeContentCursor,
  getDateKeyInTimeZone,
  getSaturdayWeekStart,
  normalizeContentName,
  parseContentEvidenceLinks,
  parseContentVersionChecklist,
  parseContentVersionMetrics,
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

  it('round trips idea priority cursors and rejects invalid sort keys', () => {
    const cursor = {
      id: '550e8400-e29b-41d4-a716-446655440000',
      priority: 1 as const,
      sortAt: new Date('2026-12-20T12:30:00.000Z'),
    };

    expect(decodeContentIdeaCursor(encodeContentIdeaCursor(cursor))).toEqual(
      cursor,
    );
    expect(decodeContentIdeaCursor('not-a-cursor')).toBeNull();
    expect(
      decodeContentIdeaCursor(
        Buffer.from(
          JSON.stringify({
            id: cursor.id,
            priority: 2,
            sortAt: cursor.sortAt.toISOString(),
          }),
        ).toString('base64url'),
      ),
    ).toBeNull();
    expect(
      decodeContentIdeaCursor(
        Buffer.from(
          JSON.stringify({
            id: cursor.id,
            priority: 1,
            sortAt: null,
          }),
        ).toString('base64url'),
      ),
    ).toBeNull();
  });

  it('parses valid JSON snapshots and ignores malformed entries', () => {
    expect(
      parseContentEvidenceLinks([
        { id: 'link-1', url: 'https://example.com', label: null },
        { id: 42, url: 'https://ignored.example.com', label: 'Ignored' },
      ]),
    ).toEqual([
      { id: 'link-1', url: 'https://example.com', label: null },
    ]);

    expect(
      parseContentVersionChecklist([
        { itemId: 'item-1', label: 'Accuracy', position: 0, checked: true },
        { itemId: 'item-2', label: 'Broken', position: -1, checked: 'yes' },
      ]),
    ).toEqual([
      { itemId: 'item-1', label: 'Accuracy', position: 0, checked: true },
    ]);

    expect(
      parseContentVersionMetrics([
        { id: 'metric-1', name: 'Views', normalizedName: 'views', value: 12 },
        { id: 'metric-2', name: 'Bad', normalizedName: 'bad', value: -1 },
      ]),
    ).toEqual([
      { id: 'metric-1', name: 'Views', normalizedName: 'views', value: 12 },
    ]);
    expect(parseContentEvidenceLinks({})).toEqual([]);
    expect(parseContentVersionChecklist(null)).toEqual([]);
    expect(parseContentVersionMetrics('broken')).toEqual([]);
  });
});
