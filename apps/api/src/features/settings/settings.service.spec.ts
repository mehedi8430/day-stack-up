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

  describe('profile', () => {
    const profileError =
      'Set a name of 80 characters or fewer and a valid IANA timezone.';

    it('returns an empty profile when no setting row exists', async () => {
      const { prisma, mocks } = createPrisma();
      mocks.userSetting.findUnique.mockResolvedValue(null);
      const service = new SettingsService(prisma);

      const result = await service.getProfile(user);

      expect(mocks.userSetting.findUnique).toHaveBeenCalledWith({
        where: {
          userId_key: { userId: user.id, key: 'profile' },
        },
        select: { value: true },
      });
      expect(result).toEqual({ name: '', timezone: null });
    });

    it('returns a stored profile', async () => {
      const { prisma, mocks } = createPrisma();
      mocks.userSetting.findUnique.mockResolvedValue({
        value: { name: 'Ada', timezone: 'Europe/Berlin' },
      });
      const service = new SettingsService(prisma);

      expect(await service.getProfile(user)).toEqual({
        name: 'Ada',
        timezone: 'Europe/Berlin',
      });
    });

    it('rejects an invalid stored profile', async () => {
      const { prisma, mocks } = createPrisma();
      mocks.userSetting.findUnique.mockResolvedValue({
        value: { name: 42, timezone: 'Mars/Olympus' },
      });
      const service = new SettingsService(prisma);

      await expect(service.getProfile(user)).rejects.toThrow(
        'Saved profile settings are invalid',
      );
    });

    it('rejects a name longer than 80 characters', async () => {
      const { prisma, mocks } = createPrisma();
      const service = new SettingsService(prisma);

      await expect(
        service.saveProfile(user, {
          name: 'a'.repeat(81),
          timezone: 'Europe/Berlin',
        }),
      ).rejects.toThrow(new BadRequestException(profileError));
      expect(mocks.userSetting.upsert).not.toHaveBeenCalled();
    });

    it('rejects a timezone that is not a known IANA zone', async () => {
      const { prisma, mocks } = createPrisma();
      const service = new SettingsService(prisma);

      await expect(
        service.saveProfile(user, { name: 'Ada', timezone: 'Mars/Olympus' }),
      ).rejects.toThrow(new BadRequestException(profileError));
      expect(mocks.userSetting.upsert).not.toHaveBeenCalled();
    });

    it('accepts an empty name and a null timezone', async () => {
      const { prisma } = createPrisma();
      const service = new SettingsService(prisma);

      expect(
        await service.saveProfile(user, { name: '   ', timezone: null }),
      ).toEqual({
        success: true,
        profile: { name: '', timezone: null },
      });
    });

    it('upserts the trimmed profile using the (userId, key) composite key', async () => {
      vi.useFakeTimers();
      vi.setSystemTime(new Date('2026-11-21T10:00:00.000Z'));
      const { prisma, mocks } = createPrisma();
      const service = new SettingsService(prisma);

      const result = await service.saveProfile(user, {
        name: '  Ada  ',
        timezone: 'Europe/Berlin',
      });

      expect(mocks.userSetting.upsert).toHaveBeenCalledWith({
        where: {
          userId_key: { userId: user.id, key: 'profile' },
        },
        create: {
          userId: user.id,
          key: 'profile',
          value: { name: 'Ada', timezone: 'Europe/Berlin' },
        },
        update: {
          value: { name: 'Ada', timezone: 'Europe/Berlin' },
          updatedAt: new Date('2026-11-21T10:00:00.000Z'),
        },
      });
      expect(result).toEqual({
        success: true,
        profile: { name: 'Ada', timezone: 'Europe/Berlin' },
      });
    });
  });
});
