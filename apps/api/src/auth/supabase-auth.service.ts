import { Inject, Injectable, UnauthorizedException } from '@nestjs/common';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { AuthenticatedUser } from './auth.types.js';

export const SUPABASE_AUTH_CLIENT_FACTORY = Symbol(
  'SUPABASE_AUTH_CLIENT_FACTORY',
);

export type SupabaseAuthClientFactory = () => SupabaseClient;

@Injectable()

export class SupabaseAuthService {
  constructor(
    @Inject(SUPABASE_AUTH_CLIENT_FACTORY)
    private readonly createClient: SupabaseAuthClientFactory,
  ) { }

  async verify(token: string): Promise<AuthenticatedUser> {
    try {
      const { data, error } = await this.createClient().auth.getUser(token);

      if (error || !data.user) {
        throw new UnauthorizedException('Invalid or expired token');
      }

      return {
        id: data.user.id,
        email: data.user.email ?? null,
      };
    } catch (error) {
      if (error instanceof UnauthorizedException) {
        throw error;
      }
      throw new UnauthorizedException('Invalid or expired token');
    }
  }
}
