import { BadRequestException, NotFoundException } from '@nestjs/common';
import type { Response } from 'express';
import type { AuthenticatedUser } from '../../auth/auth.types.js';
import type { SettingsService } from './settings.service.js';
import { SettingsController } from './settings.controller.js';

const user: AuthenticatedUser = { id: 'user-1', email: 'user@example.com' };
const avatar = {
  mimeType: 'image/png',
  data: Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  updatedAt: new Date('2026-12-17T10:00:00.000Z'),
};

function createService() {
  const mocks = {
    getWorkGoals: vi.fn(),
    saveWorkGoals: vi.fn(),
    getProfile: vi.fn(),
    saveProfile: vi.fn(),
    getAvatar: vi.fn(),
    saveAvatar: vi.fn(),
    deleteAvatar: vi.fn(),
  };
  return { service: mocks as unknown as SettingsService, mocks };
}

function createResponse() {
  const setHeader = vi.fn();
  const send = vi.fn();
  return {
    response: { setHeader, send } as unknown as Response,
    setHeader,
    send,
  };
}

describe('SettingsController avatar endpoints', () => {
  it('writes stored avatar bytes with private no-store headers', async () => {
    const { service, mocks } = createService();
    const { response, setHeader, send } = createResponse();
    mocks.getAvatar.mockResolvedValue(avatar);
    const controller = new SettingsController(service);

    await controller.getAvatar(user, response);

    expect(mocks.getAvatar).toHaveBeenCalledWith(user);
    expect(setHeader).toHaveBeenCalledWith('Content-Type', 'image/png');
    expect(setHeader).toHaveBeenCalledWith(
      'Content-Length',
      String(avatar.data.length),
    );
    expect(setHeader).toHaveBeenCalledWith(
      'Cache-Control',
      'private, no-store',
    );
    expect(setHeader).toHaveBeenCalledWith('X-Content-Type-Options', 'nosniff');
    expect(send).toHaveBeenCalledWith(avatar.data);
  });

  it('throws 404 when the user has no avatar', async () => {
    const { service, mocks } = createService();
    const { response, send } = createResponse();
    mocks.getAvatar.mockResolvedValue(null);
    const controller = new SettingsController(service);

    await expect(controller.getAvatar(user, response)).rejects.toThrow(
      NotFoundException,
    );
    expect(send).not.toHaveBeenCalled();
  });

  it('rejects an upload without a file', async () => {
    const { service, mocks } = createService();
    const controller = new SettingsController(service);

    await expect(controller.saveAvatar(user, undefined)).rejects.toThrow(
      BadRequestException,
    );
    expect(mocks.saveAvatar).not.toHaveBeenCalled();
  });

  it('delegates an uploaded avatar buffer and mime type', async () => {
    const { service, mocks } = createService();
    const result = {
      success: true,
      avatar: { mimeType: 'image/png', updatedAt: avatar.updatedAt.toISOString() },
    };
    mocks.saveAvatar.mockResolvedValue(result);
    const controller = new SettingsController(service);
    const file = {
      buffer: avatar.data,
      mimetype: 'image/png',
      size: avatar.data.length,
      originalname: 'avatar.png',
    };

    expect(await controller.saveAvatar(user, file)).toBe(result);
    expect(mocks.saveAvatar).toHaveBeenCalledWith(user, {
      data: file.buffer,
      mimeType: file.mimetype,
    });
  });

  it('delegates avatar deletion for the authenticated user', async () => {
    const { service, mocks } = createService();
    const result = { success: true as const, avatar: null };
    mocks.deleteAvatar.mockResolvedValue(result);
    const controller = new SettingsController(service);

    expect(await controller.deleteAvatar(user)).toBe(result);
    expect(mocks.deleteAvatar).toHaveBeenCalledWith(user);
  });
});
