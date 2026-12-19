import {
  BadRequestException,
  Injectable,
  InternalServerErrorException,
} from '@nestjs/common';
import type { AuthenticatedUser } from '../../auth/auth.types.js';
import {
  AVATAR_ERROR,
  PROFILE_ERROR,
  SETTINGS_ERROR,
  type ProfileAvatarResult,
  type ProfileSettings,
  type ProfileSettingsResult,
  type WorkGoalSettings,
  type WorkGoalSettingsResult,
} from '../../common/api-contracts.js';
import { isValidTimeZone } from '../../common/timezone.js';
import { PrismaService } from '../../database/prisma.service.js';
import {
  MAX_PROFILE_NAME_LENGTH,
  type SaveProfileDto,
} from './dto/save-profile.dto.js';
import type { SaveWorkGoalsDto } from './dto/save-work-goals.dto.js';

export const SETTING_KEYS = {
  workGoals: 'work-goals',
  profile: 'profile',
} as const;

export const DEFAULT_WORK_GOALS: WorkGoalSettings = {
  dailyTargetMinutes: 8 * 60,
  workdaysPerWeek: 5,
};

export const DEFAULT_PROFILE: ProfileSettings = {
  name: '',
  timezone: null,
};

export const MAX_PROFILE_AVATAR_BYTES = 2 * 1024 * 1024;

export interface SaveAvatarInput {
  data: Buffer;
  mimeType: string;
}

export interface StoredProfileAvatar {
  data: Buffer;
  mimeType: string;
  updatedAt: Date;
}

const PNG_SIGNATURE = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
]);

function matchesAvatarSignature(
  mimeType: string,
  data: Buffer,
): boolean {
  switch (mimeType) {
    case 'image/png':
      return data.length >= PNG_SIGNATURE.length &&
        data.subarray(0, PNG_SIGNATURE.length).equals(PNG_SIGNATURE);
    case 'image/jpeg':
      return data.length >= 3 &&
        data[0] === 0xff &&
        data[1] === 0xd8 &&
        data[2] === 0xff;
    case 'image/gif':
      return data.length >= 6 &&
        (data.subarray(0, 6).toString('ascii') === 'GIF87a' ||
          data.subarray(0, 6).toString('ascii') === 'GIF89a');
    case 'image/webp':
      return data.length >= 12 &&
        data.subarray(0, 4).toString('ascii') === 'RIFF' &&
        data.subarray(8, 12).toString('ascii') === 'WEBP';
    default:
      return false;
  }
}

function normalizeAvatarMimeType(mimeType: string): string {
  return mimeType.trim().toLowerCase();
}

function isValidAvatar(input: SaveAvatarInput): boolean {
  const mimeType = normalizeAvatarMimeType(input.mimeType);
  return input.data.length > 0 &&
    input.data.length <= MAX_PROFILE_AVATAR_BYTES &&
    matchesAvatarSignature(mimeType, input.data);
}

export function parseProfileSettings(value: unknown): ProfileSettings | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;

  const settings = value as Record<string, unknown>;
  const name = typeof settings.name === 'string' ? settings.name.trim() : null;
  const timezone = settings.timezone;

  if (name === null || name.length > MAX_PROFILE_NAME_LENGTH) return null;
  if (timezone === null || timezone === undefined) {
    return { name, timezone: null };
  }
  if (typeof timezone !== 'string' || !isValidTimeZone(timezone)) return null;

  return { name, timezone: timezone.trim() };
}

export function parseWorkGoalSettings(value: unknown): WorkGoalSettings | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;

  const settings = value as Record<string, unknown>;
  const dailyTargetMinutes = settings.dailyTargetMinutes;
  const workdaysPerWeek = settings.workdaysPerWeek;

  if (
    typeof dailyTargetMinutes !== 'number' ||
    !Number.isInteger(dailyTargetMinutes) ||
    dailyTargetMinutes < 15 ||
    dailyTargetMinutes > 24 * 60 ||
    dailyTargetMinutes % 15 !== 0 ||
    typeof workdaysPerWeek !== 'number' ||
    !Number.isInteger(workdaysPerWeek) ||
    workdaysPerWeek < 1 ||
    workdaysPerWeek > 7
  ) {
    return null;
  }

  return { dailyTargetMinutes, workdaysPerWeek };
}

@Injectable()
export class SettingsService {
  constructor(private readonly prisma: PrismaService) {}

  async getWorkGoals(user: AuthenticatedUser): Promise<WorkGoalSettings> {
    const setting = await this.prisma.userSetting.findUnique({
      where: {
        userId_key: { userId: user.id, key: SETTING_KEYS.workGoals },
      },
      select: { value: true },
    });

    if (!setting) return DEFAULT_WORK_GOALS;

    const parsed = parseWorkGoalSettings(setting.value);
    if (!parsed) {
      throw new InternalServerErrorException(
        'Saved work goal settings are invalid',
      );
    }
    return parsed;
  }

  async saveWorkGoals(
    user: AuthenticatedUser,
    input: SaveWorkGoalsDto,
  ): Promise<WorkGoalSettingsResult> {
    const settings = parseWorkGoalSettings(input);
    if (!settings) throw new BadRequestException(SETTINGS_ERROR);

    await this.prisma.userSetting.upsert({
      where: {
        userId_key: { userId: user.id, key: SETTING_KEYS.workGoals },
      },
      create: {
        userId: user.id,
        key: SETTING_KEYS.workGoals,
        value: {
          dailyTargetMinutes: settings.dailyTargetMinutes,
          workdaysPerWeek: settings.workdaysPerWeek,
        },
      },
      update: {
        value: {
          dailyTargetMinutes: settings.dailyTargetMinutes,
          workdaysPerWeek: settings.workdaysPerWeek,
        },
        updatedAt: new Date(),
      },
    });

    return { success: true, settings };
  }

  async getProfile(user: AuthenticatedUser): Promise<ProfileSettings> {
    const setting = await this.prisma.userSetting.findUnique({
      where: {
        userId_key: { userId: user.id, key: SETTING_KEYS.profile },
      },
      select: { value: true },
    });

    if (!setting) return DEFAULT_PROFILE;

    const parsed = parseProfileSettings(setting.value);
    if (!parsed) {
      throw new InternalServerErrorException(
        'Saved profile settings are invalid',
      );
    }
    return parsed;
  }

  async saveProfile(
    user: AuthenticatedUser,
    input: SaveProfileDto,
  ): Promise<ProfileSettingsResult> {
    const profile = parseProfileSettings(input);
    if (!profile) throw new BadRequestException(PROFILE_ERROR);

    await this.prisma.userSetting.upsert({
      where: {
        userId_key: { userId: user.id, key: SETTING_KEYS.profile },
      },
      create: {
        userId: user.id,
        key: SETTING_KEYS.profile,
        value: { name: profile.name, timezone: profile.timezone },
      },
      update: {
        value: { name: profile.name, timezone: profile.timezone },
        updatedAt: new Date(),
      },
    });

    return { success: true, profile };
  }

  async getAvatar(user: AuthenticatedUser): Promise<StoredProfileAvatar | null> {
    const avatar = await this.prisma.profileAvatar.findUnique({
      where: { userId: user.id },
      select: { mimeType: true, data: true, updatedAt: true },
    });

    if (!avatar) return null;

    return {
      mimeType: avatar.mimeType,
      data: Buffer.from(avatar.data),
      updatedAt: avatar.updatedAt,
    };
  }

  async saveAvatar(
    user: AuthenticatedUser,
    input: SaveAvatarInput,
  ): Promise<ProfileAvatarResult> {
    if (!isValidAvatar(input)) throw new BadRequestException(AVATAR_ERROR);

    const mimeType = normalizeAvatarMimeType(input.mimeType);
    const updatedAt = new Date();
    const data = input.data as Uint8Array<ArrayBuffer>;
    const avatar = await this.prisma.profileAvatar.upsert({
      where: { userId: user.id },
      create: {
        userId: user.id,
        mimeType,
        data,
      },
      update: {
        mimeType,
        data,
        updatedAt,
      },
      select: { mimeType: true, updatedAt: true },
    });

    return {
      success: true,
      avatar: {
        mimeType: avatar.mimeType,
        updatedAt: avatar.updatedAt.toISOString(),
      },
    };
  }

  async deleteAvatar(user: AuthenticatedUser): Promise<ProfileAvatarResult> {
    await this.prisma.profileAvatar.deleteMany({
      where: { userId: user.id },
    });

    return { success: true, avatar: null };
  }
}
