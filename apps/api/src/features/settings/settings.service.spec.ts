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
    profileAvatar: {
      findUnique: vi.fn(),
      upsert: vi.fn(),
      deleteMany: vi.fn(),
    },
  };

  return { prisma: mocks as unknown as PrismaService, mocks };
}

const PNG_SIGNATURE = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
]);
const JPEG_IMAGE = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
const PNG_IMAGE = Buffer.concat([PNG_SIGNATURE, Buffer.from('png-data')]);
const WEBP_IMAGE = Buffer.concat([
  Buffer.from('RIFF'),
  Buffer.from([0x24, 0x00, 0x00, 0x00]),
  Buffer.from('WEBP'),
]);
const GIF_IMAGE = Buffer.from('GIF89a', 'ascii');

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

  describe('avatar', () => {
    const avatarError =
      'Upload a JPEG, PNG, WebP, or GIF image up to 2 MB.';
    const now = new Date('2026-12-17T10:00:00.000Z');

    it('returns the stored avatar scoped to the authenticated user', async () => {
      const { prisma, mocks } = createPrisma();
      mocks.profileAvatar.findUnique.mockResolvedValue({
        mimeType: 'image/png',
        data: PNG_IMAGE,
        updatedAt: now,
      });
      const service = new SettingsService(prisma);

      const result = await service.getAvatar(user);

      expect(mocks.profileAvatar.findUnique).toHaveBeenCalledWith({
        where: { userId: user.id },
        select: { mimeType: true, data: true, updatedAt: true },
      });
      expect(result).toEqual({
        mimeType: 'image/png',
        data: PNG_IMAGE,
        updatedAt: now,
      });
    });

    it('returns null when the user has no avatar', async () => {
      const { prisma, mocks } = createPrisma();
      mocks.profileAvatar.findUnique.mockResolvedValue(null);
      const service = new SettingsService(prisma);

      expect(await service.getAvatar(user)).toBeNull();
    });

    it('rejects uploads that are not supported raster types or have mismatched content', async () => {
      const { prisma, mocks } = createPrisma();
      const service = new SettingsService(prisma);

      const invalidUploads: Array<{ mimeType: string; data: Buffer }> = [
        { mimeType: 'image/svg+xml', data: Buffer.from('<svg/>') },
        { mimeType: 'text/plain', data: Buffer.from('hello') },
        { mimeType: 'image/png', data: JPEG_IMAGE },
        { mimeType: 'image/jpeg', data: PNG_IMAGE },
        { mimeType: 'image/gif', data: Buffer.from('GIF88a') },
        { mimeType: 'image/webp', data: Buffer.from('RIFF0000WAVE') },
      ];

      for (const upload of invalidUploads) {
        await expect(service.saveAvatar(user, upload)).rejects.toThrow(
          new BadRequestException(avatarError),
        );
      }
      expect(mocks.profileAvatar.upsert).not.toHaveBeenCalled();
    });

    it('rejects empty and oversized avatar uploads', async () => {
      const { prisma, mocks } = createPrisma();
      const service = new SettingsService(prisma);
      const maxBytes = 2 * 1024 * 1024;
      const oversized = Buffer.concat([
        PNG_SIGNATURE,
        Buffer.alloc(maxBytes),
      ]);

      await expect(
        service.saveAvatar(user, { data: Buffer.alloc(0), mimeType: 'image/png' }),
      ).rejects.toThrow(new BadRequestException(avatarError));
      await expect(
        service.saveAvatar(user, { data: oversized, mimeType: 'image/png' }),
      ).rejects.toThrow(new BadRequestException(avatarError));
      expect(mocks.profileAvatar.upsert).not.toHaveBeenCalled();
    });

    it.each([
      ['image/jpeg', JPEG_IMAGE],
      ['image/png', PNG_IMAGE],
      ['image/webp', WEBP_IMAGE],
      ['image/gif', GIF_IMAGE],
    ])('accepts a valid %s image', async (mimeType, data) => {
      vi.useFakeTimers();
      vi.setSystemTime(now);
      const { prisma, mocks } = createPrisma();
      mocks.profileAvatar.upsert.mockResolvedValue({
        mimeType,
        updatedAt: now,
      });
      const service = new SettingsService(prisma);

      const result = await service.saveAvatar(user, { data, mimeType });

      expect(mocks.profileAvatar.upsert).toHaveBeenCalledWith(
        expect.objectContaining({ where: { userId: user.id } }),
      );
      expect(result).toEqual({
        success: true,
        avatar: { mimeType, updatedAt: now.toISOString() },
      });
    });

    it('accepts an image at the 2 MB limit', async () => {
      vi.useFakeTimers();
      vi.setSystemTime(now);
      const { prisma, mocks } = createPrisma();
      const maxBytes = 2 * 1024 * 1024;
      const image = Buffer.concat([
        PNG_SIGNATURE,
        Buffer.alloc(maxBytes - PNG_SIGNATURE.length),
      ]);
      mocks.profileAvatar.upsert.mockResolvedValue({
        mimeType: 'image/png',
        updatedAt: now,
      });
      const service = new SettingsService(prisma);

      await expect(
        service.saveAvatar(user, { data: image, mimeType: 'image/png' }),
      ).resolves.toEqual({
        success: true,
        avatar: { mimeType: 'image/png', updatedAt: now.toISOString() },
      });
    });

    it('upserts the avatar using the authenticated user id', async () => {
      vi.useFakeTimers();
      vi.setSystemTime(now);
      const { prisma, mocks } = createPrisma();
      mocks.profileAvatar.upsert.mockResolvedValue({
        mimeType: 'image/png',
        updatedAt: now,
      });
      const service = new SettingsService(prisma);

      const result = await service.saveAvatar(user, {
        data: PNG_IMAGE,
        mimeType: 'image/png',
      });

      expect(mocks.profileAvatar.upsert).toHaveBeenCalledWith({
        where: { userId: user.id },
        create: {
          userId: user.id,
          mimeType: 'image/png',
          data: PNG_IMAGE,
        },
        update: {
          mimeType: 'image/png',
          data: PNG_IMAGE,
          updatedAt: now,
        },
        select: { mimeType: true, updatedAt: true },
      });
      expect(result).toEqual({
        success: true,
        avatar: { mimeType: 'image/png', updatedAt: now.toISOString() },
      });
    });

    it('deletes only the authenticated user avatar', async () => {
      const { prisma, mocks } = createPrisma();
      const service = new SettingsService(prisma);

      const result = await service.deleteAvatar(user);

      expect(mocks.profileAvatar.deleteMany).toHaveBeenCalledWith({
        where: { userId: user.id },
      });
      expect(result).toEqual({ success: true, avatar: null });
    });
  });
});
