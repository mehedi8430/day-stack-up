import { Logger, ServiceUnavailableException } from '@nestjs/common';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DatabaseController } from '../database.controller.js';
import type { DatabaseHealthService } from '../database-health.service.js';

describe('DatabaseController', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('returns the database health', async () => {
    const check = vi.fn().mockResolvedValue({ status: 'ok', database: 'up' });
    const service = { check } as unknown as DatabaseHealthService;
    const controller = new DatabaseController(service);

    await expect(controller.checkDatabase()).resolves.toEqual({
      status: 'ok',
      database: 'up',
    });
  });

  it('returns 503 when the database check fails', async () => {
    const log = vi.spyOn(Logger.prototype, 'error').mockImplementation(() => {});
    const error = new Error('connection refused');
    const check = vi.fn().mockRejectedValue(error);
    const service = { check } as unknown as DatabaseHealthService;
    const controller = new DatabaseController(service);

    const thrown = await controller.checkDatabase().catch((value: unknown) => value);

    expect(thrown).toBeInstanceOf(ServiceUnavailableException);
    expect((thrown as ServiceUnavailableException).getResponse()).toEqual({
      status: 'error',
      database: 'down',
    });
    expect(log).toHaveBeenCalledWith(error);
  });
});
