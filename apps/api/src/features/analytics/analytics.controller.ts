import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type { AuthenticatedUser } from '../../auth/auth.types.js';
import { CurrentUser } from '../../auth/current-user.decorator.js';
import { SupabaseAuthGuard } from '../../auth/supabase-auth.guard.js';
import type { AnalyticsOverview } from '../../common/api-contracts.js';
import { AnalyticsService } from './analytics.service.js';
import {
  type GetAnalyticsOverviewQueryDto,
  getAnalyticsOverviewQuerySchema,
} from './dto/get-analytics-overview-query.dto.js';

@ApiTags('analytics')
@ApiBearerAuth()
@Controller('analytics')
@UseGuards(SupabaseAuthGuard)
export class AnalyticsController {
  constructor(private readonly analyticsService: AnalyticsService) {}

  @Get('overview')
  getOverview(
    @CurrentUser() user: AuthenticatedUser,
    @Query({ schema: getAnalyticsOverviewQuerySchema })
    query: GetAnalyticsOverviewQueryDto,
  ): Promise<AnalyticsOverview> {
    return this.analyticsService.getOverview(user, query);
  }
}
