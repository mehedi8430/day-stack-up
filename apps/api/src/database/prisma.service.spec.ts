import { ConfigService } from '@nestjs/config';
import { describe, expect, it, vi } from 'vitest';
import { PrismaService } from './prisma.service.js';

function createConfig(
  values: Record<string, string | undefined>,
): ConfigService {
  return {
    get: vi.fn((key: string) => values[key]),
  } as unknown as ConfigService;
}

const connectionString =
  'postgresql://user:pass@localhost:5432/daystackup?schema=public';

describe('PrismaService', () => {
  it('connects on module init', async () => {
    const service = new PrismaService(
      createConfig({ DATABASE_URL: connectionString }),
    );
    const connect = vi.spyOn(service, '$connect').mockResolvedValue();

    await expect(service.onModuleInit()).resolves.toBeUndefined();

    expect(connect).toHaveBeenCalledOnce();
  });

  it('disconnects on module destroy', async () => {
    const service = new PrismaService(
      createConfig({ DATABASE_URL: connectionString }),
    );
    const disconnect = vi.spyOn(service, '$disconnect').mockResolvedValue();

    await expect(service.onModuleDestroy()).resolves.toBeUndefined();

    expect(disconnect).toHaveBeenCalledOnce();
  });

  it('throws when no connection string is configured', () => {
    expect(() => new PrismaService(createConfig({}))).toThrow(
      'DATABASE_URL or SUPABASE_DATABASE_URL must be set',
    );
  });

  it('falls back to SUPABASE_DATABASE_URL', () => {
    expect(
      () =>
        new PrismaService(
          createConfig({ SUPABASE_DATABASE_URL: connectionString }),
        ),
    ).not.toThrow();
  });
});
