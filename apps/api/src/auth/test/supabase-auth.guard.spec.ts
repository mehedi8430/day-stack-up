import { ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import type { AuthenticatedUser } from '../auth.types.js';
import { SupabaseAuthGuard } from '../supabase-auth.guard.js';
import type { SupabaseAuthService } from '../supabase-auth.service.js';

const user: AuthenticatedUser = { id: 'user-1', email: 'user@example.com' };

function contextFor(
  headers: Record<string, string>,
  request: { headers: Record<string, string>; user?: AuthenticatedUser } = {
    headers,
  },
): ExecutionContext {
  return {
    switchToHttp: () => ({ getRequest: () => request }),
  } as unknown as ExecutionContext;
}

describe('SupabaseAuthGuard', () => {
  it('attaches the verified user to a bearer request', async () => {
    const verify = vi.fn().mockResolvedValue(user);
    const guard = new SupabaseAuthGuard({ verify } as unknown as SupabaseAuthService);
    const request = { headers: { authorization: 'Bearer access-token' } };

    await expect(
      guard.canActivate(contextFor(request.headers, request)),
    ).resolves.toBe(true);
    expect(verify).toHaveBeenCalledWith('access-token');
    expect(request.user).toEqual(user);
  });

  it('rejects a request without an authorization header', async () => {
    const verify = vi.fn();
    const guard = new SupabaseAuthGuard({ verify } as unknown as SupabaseAuthService);

    await expect(guard.canActivate(contextFor({}))).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
    expect(verify).not.toHaveBeenCalled();
  });

  it('rejects an authorization header without the bearer scheme', async () => {
    const verify = vi.fn();
    const guard = new SupabaseAuthGuard({ verify } as unknown as SupabaseAuthService);

    await expect(
      guard.canActivate(contextFor({ authorization: 'Basic abc123' })),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(verify).not.toHaveBeenCalled();
  });

  it('rejects a request when token verification fails', async () => {
    const verify = vi.fn().mockRejectedValue(new UnauthorizedException());
    const guard = new SupabaseAuthGuard({ verify } as unknown as SupabaseAuthService);

    await expect(
      guard.canActivate(contextFor({ authorization: 'Bearer bad-token' })),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });
});
