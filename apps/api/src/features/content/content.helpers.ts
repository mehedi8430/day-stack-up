import { BadRequestException } from '@nestjs/common';
import type { AuthenticatedUser } from '../../auth/auth.types.js';
import { isValidTimeZone } from '../../common/timezone.js';
import type { SettingsService } from '../settings/settings.service.js';

export function isUniqueConstraintError(error: unknown): boolean {
  return (
    error !== null &&
    typeof error === 'object' &&
    'code' in error &&
    error.code === 'P2002'
  );
}

export function toUtcDate(value: string): Date {
  return new Date(`${value}T00:00:00.000Z`);
}

export async function getEffectiveContentTimeZone(
  settingsService: SettingsService,
  user: AuthenticatedUser,
  requestedTimeZone?: string,
): Promise<string> {
  const profile = await settingsService.getProfile(user);
  const timeZone = profile.timezone ?? requestedTimeZone;
  if (!timeZone || !isValidTimeZone(timeZone)) {
    throw new BadRequestException(
      'A valid IANA time zone is required for this request.',
    );
  }
  return timeZone;
}
