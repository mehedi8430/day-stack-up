import { BadRequestException } from '@nestjs/common';
import type { AuthenticatedUser } from '../../auth/auth.types.js';
import { SETTINGS_ERROR } from '../../common/api-contracts.js';
import type { PrismaService } from '../../database/prisma.service.js';
import {
  DEFAULT_WORK_GOALS,
  SettingsService,
} from './settings.service.js';

const user: AuthenticatedUser = { id: 'user-1', email: 'user@example.com' };

function createPrisma() {
  const mocks = {
    userSetting: {
      findUnique: vi.fn(),
      upsert: vi.fn(),
    },
  };

  return { prisma: mocks as unknown as PrismaService, mocks };
}

describe('SettingsService', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('returns defaults when no setting row exists', async () => {
    const { prisma, mocks } = createPrisma();
    mocks.userSetting.findUnique.mockResolvedValue(null);
    const service = new SettingsService(prisma);

    const result = await service.getWorkGoals(user);

    expect(mocks.userSetting.findUnique).toHaveBeenCalledWith({
      where: {
        userId_key: { userId: user.id, key: 'work-goals' },
      },
      select: { value: true },
    });
    expect(result).toEqual(DEFAULT_WORK_GOALS);
  });

  it('returns a valid stored setting', async () => {
    const { prisma, mocks } = createPrisma();
    mocks.userSetting.findUnique.mockResolvedValue({
      value: { dailyTargetMinutes: 420, workdaysPerWeek: 4 },
    });
    const service = new SettingsService(prisma);

    expect(await service.getWorkGoals(user)).toEqual({
      dailyTargetMinutes: 420,
      workdaysPerWeek: 4,
    });
  });

  it('rejects an invalid stored setting', async () => {
    const { prisma, mocks } = createPrisma();
    mocks.userSetting.findUnique.mockResolvedValue({
      value: { dailyTargetMinutes: 20, workdaysPerWeek: 4 },
    });
    const service = new SettingsService(prisma);

    await expect(service.getWorkGoals(user)).rejects.toThrow(
      'Saved work goal settings are invalid',
    );
  });

  it('rejects invalid input with the existing settings message', async () => {
    const { prisma, mocks } = createPrisma();
    const service = new SettingsService(prisma);

    await expect(
      service.saveWorkGoals(user, {
        dailyTargetMinutes: 20,
        workdaysPerWeek: 5,
      }),
    ).rejects.toThrow(new BadRequestException(SETTINGS_ERROR));
    expect(mocks.userSetting.upsert).not.toHaveBeenCalled();
  });

  it('upserts work goals using the (userId, key) composite key', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-11-21T10:00:00.000Z'));
    const { prisma, mocks } = createPrisma();
    const service = new SettingsService(prisma);

    const result = await service.saveWorkGoals(user, {
      dailyTargetMinutes: 480,
      workdaysPerWeek: 5,
    });

    expect(mocks.userSetting.upsert).toHaveBeenCalledWith({
      where: {
        userId_key: { userId: user.id, key: 'work-goals' },
      },
      create: {
        userId: user.id,
        key: 'work-goals',
        value: { dailyTargetMinutes: 480, workdaysPerWeek: 5 },
      },
      update: {
        value: { dailyTargetMinutes: 480, workdaysPerWeek: 5 },
        updatedAt: new Date('2026-11-21T10:00:00.000Z'),
      },
    });
    expect(result).toEqual({
      success: true,
      settings: { dailyTargetMinutes: 480, workdaysPerWeek: 5 },
    });
  });
});
