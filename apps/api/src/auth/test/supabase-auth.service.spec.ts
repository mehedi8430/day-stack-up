import {
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import type { SupabaseClient } from '@supabase/supabase-js';
import { describe, expect, it, vi } from 'vitest';
import { SupabaseAuthService } from '../supabase-auth.service.js';

describe('SupabaseAuthService', () => {
  it('verifies a bearer token and returns the authenticated user', async () => {
    const getUser = vi.fn().mockResolvedValue({
      data: { user: { id: 'user-1', email: 'user@example.com' } },
      error: null,
    });
    const client = { auth: { getUser } } as unknown as SupabaseClient;
    const service = new SupabaseAuthService(client);

    await expect(service.verify('access-token')).resolves.toEqual({
      id: 'user-1',
      email: 'user@example.com',
    });
    expect(getUser).toHaveBeenCalledWith('access-token');
  });

  it('rejects a token when Supabase reports an error', async () => {
    const getUser = vi.fn().mockResolvedValue({
      data: { user: null },
      error: Object.assign(new Error('bad token'), { status: 401 }),
    });
    const client = { auth: { getUser } } as unknown as SupabaseClient;
    const service = new SupabaseAuthService(client);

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
    const service = new SupabaseAuthService(client);

    await expect(service.verify('missing-user-token')).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it('returns a service error when Supabase is unavailable', async () => {
    const getUser = vi.fn().mockResolvedValue({
      data: { user: null },
      error: Object.assign(new Error('provider unavailable'), { status: 503 }),
    });
    const client = { auth: { getUser } } as unknown as SupabaseClient;
    const service = new SupabaseAuthService(client);

    await expect(service.verify('access-token')).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
  });

  it('returns a service error when the Supabase request throws', async () => {
    const getUser = vi.fn().mockRejectedValue(new Error('network failure'));
    const client = { auth: { getUser } } as unknown as SupabaseClient;
    const service = new SupabaseAuthService(client);

    await expect(service.verify('access-token')).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
  });
});
