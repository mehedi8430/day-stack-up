import { Module, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createClient } from '@supabase/supabase-js';
import { AuthController } from './auth.controller.js';
import {
  SUPABASE_AUTH_CLIENT_FACTORY,
  SupabaseAuthClientFactory,
  SupabaseAuthService,
} from './supabase-auth.service.js';
import { SupabaseAuthGuard } from './supabase-auth.guard.js';

@Module({
  controllers: [AuthController],
  providers: [
    SupabaseAuthService,
    SupabaseAuthGuard,
    {
      provide: SUPABASE_AUTH_CLIENT_FACTORY,
      inject: [ConfigService],
      useFactory:
        (config: ConfigService): SupabaseAuthClientFactory =>
          () => {
            const supabaseUrl =
              config.get<string>('SUPABASE_URL') ??
              config.get<string>('NEXT_PUBLIC_SUPABASE_URL');
            const supabaseAnonKey =
              config.get<string>('SUPABASE_ANON_KEY') ??
              config.get<string>('NEXT_PUBLIC_SUPABASE_ANON_KEY');

            if (!supabaseUrl || !supabaseAnonKey) {
              throw new UnauthorizedException('Supabase Auth is not configured');
            }

            return createClient(supabaseUrl.replace(/\/$/, ''), supabaseAnonKey, {
              auth: {
                autoRefreshToken: false,
                detectSessionInUrl: false,
                persistSession: false,
              },
            });
          },
    },
  ],
  exports: [SupabaseAuthGuard, SupabaseAuthService],
})
export class AuthModule { }
