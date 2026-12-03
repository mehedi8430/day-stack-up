import type { ConfigService } from '@nestjs/config';
import { describe, expect, it, vi } from 'vitest';
import type { PrismaService } from '../../database/prisma.service.js';
import { AuthController } from '../auth.controller.js';

describe('AuthController', () => {
  it('returns the current authenticated user', () => {
    const controller = new AuthController(
      {} as unknown as PrismaService,
      {} as unknown as ConfigService,
    );
    const user = { id: 'user-1', email: 'user@example.com' };

    expect(controller.me(user)).toBe(user);
  });

  it('bootstraps a local auth user when local bootstrap is enabled', async () => {
    const executeRaw = vi.fn().mockResolvedValue(1);
    const prisma = { $executeRaw: executeRaw } as unknown as PrismaService;
    const config = {
      get: vi.fn((key: string) =>
        key === 'LOCAL_AUTH_BOOTSTRAP' ? '1' : undefined,
      ),
    } as unknown as ConfigService;
    const controller = new AuthController(prisma, config);

    await controller.localBootstrap({
      id: 'user-1',
      email: 'user@example.com',
    });

    expect(executeRaw).toHaveBeenCalledTimes(1);
    expect(executeRaw.mock.calls[0].slice(1)).toEqual([
      'user-1',
      'user@example.com',
    ]);
  });

  it('does not write to auth.users when local bootstrap is disabled', async () => {
    const executeRaw = vi.fn();
    const prisma = { $executeRaw: executeRaw } as unknown as PrismaService;
    const config = {
      get: vi.fn(() => undefined),
    } as unknown as ConfigService;
    const controller = new AuthController(prisma, config);

    await controller.localBootstrap({
      id: 'user-1',
      email: 'user@example.com',
    });

    expect(executeRaw).not.toHaveBeenCalled();
  });
});
