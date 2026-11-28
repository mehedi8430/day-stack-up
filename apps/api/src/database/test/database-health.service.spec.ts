import { describe, expect, it, vi } from 'vitest';
import { DatabaseHealthService } from '../database-health.service.js';
import type { PrismaService } from '../prisma.service.js';

describe('DatabaseHealthService', () => {
  it('reports the database as up after a read-only query', async () => {
    const queryRaw = vi.fn().mockResolvedValue([{ one: 1 }]);
    const prisma = { $queryRaw: queryRaw } as unknown as PrismaService;
    const service = new DatabaseHealthService(prisma);

    await expect(service.check()).resolves.toEqual({
      status: 'ok',
      database: 'up',
    });

    expect(queryRaw).toHaveBeenCalledOnce();
  });
});
