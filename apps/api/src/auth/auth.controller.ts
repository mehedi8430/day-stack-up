import { Controller, Get, Post, UseGuards } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../database/prisma.service.js';
import { CurrentUser } from './current-user.decorator.js';
import type { AuthenticatedUser } from './auth.types.js';
import { SupabaseAuthGuard } from './supabase-auth.guard.js';

@Controller('auth')

export class AuthController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) { }

  @Get('me')
  @UseGuards(SupabaseAuthGuard)
  me(@CurrentUser() user: AuthenticatedUser): AuthenticatedUser {
    return user;
  }

  @Post('local-bootstrap')
  @UseGuards(SupabaseAuthGuard)
  async localBootstrap(@CurrentUser() user: AuthenticatedUser): Promise<void> {
    if (this.config.get<string>('LOCAL_AUTH_BOOTSTRAP') !== '1') {
      return;
    }

    await this.prisma.$executeRaw`
      INSERT INTO "auth"."users" ("id", "email")
      VALUES (${user.id}::uuid, ${user.email ?? null})
      ON CONFLICT ("id") DO NOTHING
    `;
  }
}
