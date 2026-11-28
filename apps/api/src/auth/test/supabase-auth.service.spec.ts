import { UnauthorizedException } from '@nestjs/common';
import type { SupabaseClient } from '@supabase/supabase-js';
import { describe, expect, it, vi } from 'vitest';
import { SupabaseAuthService } from './supabase-auth.service.js';

describe('SupabaseAuthService', () => {
  it('verifies a bearer token and returns the authenticated user', async () => {
    const getUser = vi.fn().mockResolvedValue({
      data: { user: { id: 'user-1', email: 'user@example.com' } },
      error: null,
    });
    const client = { auth: { getUser } } as unknown as SupabaseClient;
    const clientFactory = vi.fn(() => client);
    const service = new SupabaseAuthService(clientFactory);

    await expect(service.verify('access-token')).resolves.toEqual({
      id: 'user-1',
      email: 'user@example.com',
    });
    expect(clientFactory).toHaveBeenCalledTimes(1);
    expect(getUser).toHaveBeenCalledWith('access-token');
  });

  it('rejects a token when Supabase reports an error', async () => {
    const getUser = vi.fn().mockResolvedValue({
      data: { user: null },
      error: new Error('bad token'),
    });
    const client = { auth: { getUser } } as unknown as SupabaseClient;
    const service = new SupabaseAuthService(() => client);

    await expect(service.verify('bad-token')).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it('rejects a token when Supabase returns no user', async () => {
    const getUser = vi.fn().mockResolvedValue({
      data: { user: null },
      error: null,
    });
    const client = { auth: { getUser } } as unknown as SupabaseClient;
    const service = new SupabaseAuthService(() => client);

    await expect(service.verify('missing-user-token')).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });
});
