import {
  BadRequestException,
  Injectable,
  InternalServerErrorException,
} from '@nestjs/common';
import type { AuthenticatedUser } from '../../auth/auth.types.js';
import {
  SETTINGS_ERROR,
  type WorkGoalSettings,
  type WorkGoalSettingsResult,
} from '../../common/api-contracts.js';
import { PrismaService } from '../../database/prisma.service.js';
import type { SaveWorkGoalsDto } from './dto/save-work-goals.dto.js';

export const SETTING_KEYS = {
  workGoals: 'work-goals',
} as const;

export const DEFAULT_WORK_GOALS: WorkGoalSettings = {
  dailyTargetMinutes: 8 * 60,
  workdaysPerWeek: 5,
};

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
}
