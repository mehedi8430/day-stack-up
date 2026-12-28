export interface ContentEvidenceLinkRecord {
  id: string;
  url: string;
  label: string | null;
}

export interface ContentVersionChecklistRecord {
  itemId: string;
  label: string;
  position: number;
  checked: boolean;
}

export interface ContentVersionMetricRecord {
  id: string;
  name: string;
  normalizedName: string;
  value: number;
}

function isJsonObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function parseContentEvidenceLinks(
  value: unknown,
): ContentEvidenceLinkRecord[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((entry) => {
    if (
      !isJsonObject(entry) ||
      typeof entry.id !== 'string' ||
      typeof entry.url !== 'string' ||
      (typeof entry.label !== 'string' && entry.label !== null)
    ) {
      return [];
    }
    return [{ id: entry.id, url: entry.url, label: entry.label }];
  });
}

export function parseContentVersionChecklist(
  value: unknown,
): ContentVersionChecklistRecord[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((entry) => {
    if (
      !isJsonObject(entry) ||
      typeof entry.itemId !== 'string' ||
      typeof entry.label !== 'string' ||
      typeof entry.position !== 'number' ||
      !Number.isFinite(entry.position) ||
      typeof entry.checked !== 'boolean'
    ) {
      return [];
    }
    return [
      {
        itemId: entry.itemId,
        label: entry.label,
        position: entry.position,
        checked: entry.checked,
      },
    ];
  });
}

export function parseContentVersionMetrics(
  value: unknown,
): ContentVersionMetricRecord[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((entry) => {
    if (
      !isJsonObject(entry) ||
      typeof entry.id !== 'string' ||
      typeof entry.name !== 'string' ||
      typeof entry.normalizedName !== 'string' ||
      typeof entry.value !== 'number' ||
      !Number.isFinite(entry.value) ||
      entry.value < 0
    ) {
      return [];
    }
    return [
      {
        id: entry.id,
        name: entry.name,
        normalizedName: entry.normalizedName,
        value: entry.value,
      },
    ];
  });
}

export function getDateKeyInTimeZone(now: Date, timeZone: string): string {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);
  const values = Object.fromEntries(
    parts.map(({ type, value }) => [type, value]),
  );

  return `${values.year}-${values.month}-${values.day}`;
}

export function getSaturdayWeekStart(dateKey: string): Date {
  const date = new Date(`${dateKey}T00:00:00.000Z`);
  const daysSinceSaturday = (date.getUTCDay() + 1) % 7;
  date.setUTCDate(date.getUTCDate() - daysSinceSaturday);
  return date;
}

export function parseContentDate(value: string | null | undefined): Date | null {
  return value ? new Date(`${value}T00:00:00.000Z`) : null;
}

export function parseContentTime(value: string | null | undefined): Date | null {
  return value ? new Date(`1970-01-01T${value}:00.000Z`) : null;
}

export function addContentDays(date: Date, days: number): Date {
  const result = new Date(date);
  result.setUTCDate(result.getUTCDate() + days);
  return result;
}

export function getContentMonthRange(month: string): {
  start: Date;
  end: Date;
} {
  const [yearText, monthText] = month.split('-');
  const year = Number(yearText);
  const monthIndex = Number(monthText) - 1;
  return {
    start: new Date(Date.UTC(year, monthIndex, 1)),
    end: new Date(Date.UTC(year, monthIndex + 1, 0)),
  };
}

export function normalizeContentName(value: string): string {
  return value.trim().normalize('NFKC').toLowerCase();
}

export function encodeContentCursor(value: {
  id: string;
  updatedAt: Date;
}): string {
  return Buffer.from(
    JSON.stringify({ id: value.id, updatedAt: value.updatedAt.toISOString() }),
  ).toString('base64url');
}

export interface ContentIdeaCursor {
  id: string;
  priority: 0 | 1;
  sortAt: Date;
}

export function encodeContentIdeaCursor(value: ContentIdeaCursor): string {
  return Buffer.from(
    JSON.stringify({
      id: value.id,
      priority: value.priority,
      sortAt: value.sortAt.toISOString(),
    }),
  ).toString('base64url');
}

export function decodeContentIdeaCursor(
  value: string,
): ContentIdeaCursor | null {
  try {
    const parsed: unknown = JSON.parse(
      Buffer.from(value, 'base64url').toString('utf8'),
    );
    if (
      parsed === null ||
      typeof parsed !== 'object' ||
      !('id' in parsed) ||
      !('priority' in parsed) ||
      !('sortAt' in parsed) ||
      typeof parsed.id !== 'string' ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
        parsed.id,
      ) ||
      (parsed.priority !== 0 && parsed.priority !== 1) ||
      typeof parsed.sortAt !== 'string'
    ) {
      return null;
    }

    const sortAt = new Date(parsed.sortAt);
    if (
      Number.isNaN(sortAt.getTime()) ||
      sortAt.toISOString() !== parsed.sortAt
    ) {
      return null;
    }

    return {
      id: parsed.id,
      priority: parsed.priority,
      sortAt,
    };
  } catch {
    return null;
  }
}

export function decodeContentCursor(value: string): {
  id: string;
  updatedAt: Date;
} | null {
  try {
    const parsed: unknown = JSON.parse(
      Buffer.from(value, 'base64url').toString('utf8'),
    );
    if (
      parsed === null ||
      typeof parsed !== 'object' ||
      !('id' in parsed) ||
      !('updatedAt' in parsed) ||
      typeof parsed.id !== 'string' ||
      typeof parsed.updatedAt !== 'string' ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
        parsed.id,
      )
    ) {
      return null;
    }

    const updatedAt = new Date(parsed.updatedAt);
    if (
      Number.isNaN(updatedAt.getTime()) ||
      updatedAt.toISOString() !== parsed.updatedAt
    ) {
      return null;
    }

    return { id: parsed.id, updatedAt };
  } catch {
    return null;
  }
}
