import {
  Inject,
  Injectable,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { AuthenticatedUser } from './auth.types.js';

export const SUPABASE_AUTH_CLIENT = Symbol('SUPABASE_AUTH_CLIENT');

@Injectable()
export class SupabaseAuthService {
  constructor(
    @Inject(SUPABASE_AUTH_CLIENT)
    private readonly supabase: SupabaseClient,
  ) {}

  async verify(token: string): Promise<AuthenticatedUser> {
    try {
      const { data, error } = await this.supabase.auth.getUser(token);

      if (error) {
        if (error.status === 400 || error.status === 401) {
          throw new UnauthorizedException('Invalid or expired token');
        }

        throw new ServiceUnavailableException(
          'Authentication provider unavailable',
        );
      }

      if (!data.user) {
        throw new UnauthorizedException('Invalid or expired token');
      }

      return {
        id: data.user.id,
        email: data.user.email ?? null,
      };
    } catch (error) {
      if (
        error instanceof UnauthorizedException ||
        error instanceof ServiceUnavailableException
      ) {
        throw error;
      }

      throw new ServiceUnavailableException(
        'Authentication provider unavailable',
      );
    }
  }
}
