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
