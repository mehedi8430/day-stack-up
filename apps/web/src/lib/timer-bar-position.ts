export type TimerBarPosition = { x: number; y: number };
export type TimerBarSize = { width: number; height: number };

export const TIMER_BAR_POSITION_STORAGE_KEY = "habit-focus-timer-position";
export const TIMER_BAR_COLLAPSED_STORAGE_KEY = "habit-focus-timer-collapsed";
export const TIMER_BAR_VIEWPORT_MARGIN = 8;

export function clampTimerBarPosition(
  position: TimerBarPosition,
  viewport: TimerBarSize,
  bar: TimerBarSize,
  margin = TIMER_BAR_VIEWPORT_MARGIN,
): TimerBarPosition {
  const maxX = Math.max(margin, viewport.width - bar.width - margin);
  const maxY = Math.max(margin, viewport.height - bar.height - margin);

  return {
    x: Math.round(Math.min(Math.max(position.x, margin), maxX)),
    y: Math.round(Math.min(Math.max(position.y, margin), maxY)),
  };
}

export function parseTimerBarCollapsed(raw: string | null): boolean {
  return raw === "1";
}

export function parseTimerBarPosition(
  raw: string | null,
): TimerBarPosition | null {
  if (!raw) return null;

  try {
    const value: unknown = JSON.parse(raw);
    if (typeof value !== "object" || value === null) return null;

    const { x, y } = value as { x?: unknown; y?: unknown };
    if (
      typeof x !== "number" ||
      typeof y !== "number" ||
      !Number.isFinite(x) ||
      !Number.isFinite(y)
    ) {
      return null;
    }

    return { x, y };
  } catch {
    return null;
  }
}
