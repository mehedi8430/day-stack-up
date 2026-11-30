import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import type { Request } from 'express';
import type { AuthenticatedUser } from './auth.types.js';
import { SupabaseAuthService } from './supabase-auth.service.js';

type RequestWithUser = Request & { user?: AuthenticatedUser };

@Injectable()
export class SupabaseAuthGuard implements CanActivate {
  constructor(private readonly authService: SupabaseAuthService) { }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<RequestWithUser>();
    const authorization = request.headers.authorization ?? '';
    const match = /^Bearer (.+)$/.exec(authorization);

    if (!match) {
      throw new UnauthorizedException();
    }

    request.user = await this.authService.verify(match[1]);
    return true;
  }
}
