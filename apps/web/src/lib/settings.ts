export const SETTING_KEYS = {
  workGoals: "work-goals",
  profile: "profile",
} as const;

export interface WorkGoalSettings {
  dailyTargetMinutes: number;
  workdaysPerWeek: number;
}

export const MAX_PROFILE_NAME_LENGTH = 80;
export const MAX_PROFILE_AVATAR_BYTES = 2 * 1024 * 1024;
export const PROFILE_AVATAR_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
] as const;
export const PROFILE_AVATAR_ERROR =
  "Upload a JPEG, PNG, WebP, or GIF image up to 2 MB.";

export interface ProfileSettings {
  name: string;
  timezone: string | null;
}

export function validateProfileAvatarFile(file: {
  type: string;
  size: number;
}): string | null {
  if (!PROFILE_AVATAR_TYPES.some((type) => type === file.type)) {
    return PROFILE_AVATAR_ERROR;
  }
  if (file.size <= 0 || file.size > MAX_PROFILE_AVATAR_BYTES) {
    return PROFILE_AVATAR_ERROR;
  }
  return null;
}

export const DEFAULT_WORK_GOALS: WorkGoalSettings = {
  dailyTargetMinutes: 8 * 60,
  workdaysPerWeek: 5,
};

export function getWeeklyWorkTargetMinutes(
  settings: WorkGoalSettings,
): number {
  return settings.dailyTargetMinutes * settings.workdaysPerWeek;
}

export function isQualifyingWorkday(
  minutesWorked: number,
  settings: WorkGoalSettings,
): boolean {
  return minutesWorked >= settings.dailyTargetMinutes;
}

export function parseWorkGoalSettings(
  value: unknown,
): WorkGoalSettings | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;

  const settings = value as Record<string, unknown>;
  const dailyTargetMinutes = settings.dailyTargetMinutes;
  const workdaysPerWeek = settings.workdaysPerWeek;

  if (
    typeof dailyTargetMinutes !== "number" ||
    !Number.isInteger(dailyTargetMinutes) ||
    dailyTargetMinutes < 15 ||
    dailyTargetMinutes > 24 * 60 ||
    dailyTargetMinutes % 15 !== 0 ||
    typeof workdaysPerWeek !== "number" ||
    !Number.isInteger(workdaysPerWeek) ||
    workdaysPerWeek < 1 ||
    workdaysPerWeek > 7
  ) {
    return null;
  }

  return { dailyTargetMinutes, workdaysPerWeek };
}
