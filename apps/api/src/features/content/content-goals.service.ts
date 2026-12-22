import { Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import type { AuthenticatedUser } from '../../auth/auth.types.js';
import type {
  ContentCalendarResult,
  ContentGoalResult,
  ContentOverviewResult,
} from '../../common/api-contracts.js';
import { PrismaService } from '../../database/prisma.service.js';
import { SettingsService } from '../settings/settings.service.js';
import type { GetContentCalendarQueryDto } from './dto/get-content-calendar-query.dto.js';
import type { GetContentOverviewQueryDto } from './dto/get-content-overview-query.dto.js';
import type {
  GetContentGoalQueryDto,
  SaveContentGoalDto,
} from './dto/save-content-goal.dto.js';
import {
  CONTENT_VERSION_INCLUDE,
  mapContentCalendarVersion,
  mapContentVersion,
  mapContentWeeklyGoal,
} from './content.mapper.js';
import {
  addContentDays,
  getContentMonthRange,
  getDateKeyInTimeZone,
  getSaturdayWeekStart,
} from './content.utils.js';
import {
  getEffectiveContentTimeZone,
  toUtcDate,
} from './content.helpers.js';

@Injectable()
export class ContentGoalsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly settingsService: SettingsService,
  ) {}

  private async getGoalForWeek(
    user: AuthenticatedUser,
    effectiveWeekStart: Date,
  ) {
    let goal = await this.prisma.contentWeeklyGoal.findFirst({
      where: {
        userId: user.id,
        effectiveWeekStart: { lte: effectiveWeekStart },
      },
      orderBy: { effectiveWeekStart: 'desc' },
    });
    if (!goal) {
      await this.prisma.contentWeeklyGoal.createMany({
        data: [{ userId: user.id, effectiveWeekStart, weeklyTarget: 2 }],
        skipDuplicates: true,
      });
      goal = await this.prisma.contentWeeklyGoal.findUnique({
        where: {
          userId_effectiveWeekStart: {
            userId: user.id,
            effectiveWeekStart,
          },
        },
      });
    }
    if (!goal) throw new Error('The current content goal could not be loaded.');
    return goal;
  }

  async getGoal(
    user: AuthenticatedUser,
    query: GetContentGoalQueryDto,
  ): Promise<ContentGoalResult> {
    const timeZone = await getEffectiveContentTimeZone(
      this.settingsService,
      user,
      query.timeZone,
    );
    const localDate = getDateKeyInTimeZone(new Date(), timeZone);
    const goal = await this.getGoalForWeek(
      user,
      getSaturdayWeekStart(localDate),
    );
    return { goal: mapContentWeeklyGoal(goal) };
  }

  async saveGoal(
    user: AuthenticatedUser,
    input: SaveContentGoalDto,
  ): Promise<ContentGoalResult> {
    const timeZone = await getEffectiveContentTimeZone(
      this.settingsService,
      user,
      input.timeZone,
    );
    const localDate = getDateKeyInTimeZone(new Date(), timeZone);
    const effectiveWeekStart = getSaturdayWeekStart(localDate);
    const goal = await this.prisma.contentWeeklyGoal.upsert({
      where: {
        userId_effectiveWeekStart: {
          userId: user.id,
          effectiveWeekStart,
        },
      },
      create: {
        userId: user.id,
        effectiveWeekStart,
        weeklyTarget: input.weeklyTarget,
      },
      update: { weeklyTarget: input.weeklyTarget },
    });
    return { goal: mapContentWeeklyGoal(goal) };
  }

  async getOverview(
    user: AuthenticatedUser,
    query: GetContentOverviewQueryDto,
  ): Promise<ContentOverviewResult> {
    const timeZone = await getEffectiveContentTimeZone(
      this.settingsService,
      user,
      query.timeZone,
    );
    const today = getDateKeyInTimeZone(new Date(), timeZone);
    const weekStart = getSaturdayWeekStart(today);
    const weekEnd = addContentDays(weekStart, 6);
    const upcomingEnd = addContentDays(toUtcDate(today), 7);
    const goal = await this.getGoalForWeek(user, weekStart);
    const versionScope: Prisma.ContentChannelVersionWhereInput = {
      userId: user.id,
      archivedAt: null,
      idea: { is: { userId: user.id, archivedAt: null } },
      channel: { is: { userId: user.id } },
    };
    const [publishedCount, upcoming, reviewsDue] = await Promise.all([
      this.prisma.contentChannelVersion.count({
        where: {
          ...versionScope,
          status: { in: ['published', 'reviewed'] },
          actualDate: { gte: weekStart, lte: weekEnd },
        },
      }),
      this.prisma.contentChannelVersion.findMany({
        where: {
          ...versionScope,
          status: 'scheduled',
          plannedDate: {
            gte: toUtcDate(today),
            lte: upcomingEnd,
          },
        },
        orderBy: [{ plannedDate: 'asc' }, { plannedTime: 'asc' }, { id: 'asc' }],
        include: CONTENT_VERSION_INCLUDE,
        take: 100,
      }),
      this.prisma.contentChannelVersion.findMany({
        where: {
          ...versionScope,
          status: 'published',
          reviewDueDate: { lte: toUtcDate(today) },
        },
        orderBy: [{ reviewDueDate: 'asc' }, { id: 'asc' }],
        include: CONTENT_VERSION_INCLUDE,
        take: 100,
      }),
    ]);

    return {
      goal: mapContentWeeklyGoal(goal),
      publishedCount,
      upcoming: upcoming.map(mapContentVersion),
      reviewsDue: reviewsDue.map(mapContentVersion),
    };
  }

  async getCalendar(
    user: AuthenticatedUser,
    query: GetContentCalendarQueryDto,
  ): Promise<ContentCalendarResult> {
    await getEffectiveContentTimeZone(
      this.settingsService,
      user,
      query.timeZone,
    );
    const { start, end } = getContentMonthRange(query.month);
    const where: Prisma.ContentChannelVersionWhereInput = {
      userId: user.id,
      archivedAt: null,
      idea: { is: { userId: user.id, archivedAt: null } },
      channel: { is: { userId: user.id } },
      OR: [
        {
          status: { in: ['selected', 'draft', 'review', 'scheduled'] },
          plannedDate: { gte: start, lte: end },
        },
        {
          status: { in: ['published', 'reviewed'] },
          actualDate: { gte: start, lte: end },
        },
      ],
    };
    if (query.status) where.status = query.status;
    if (query.channelId) where.channelId = query.channelId;
    if (query.q) {
      where.idea = {
        is: {
          userId: user.id,
          archivedAt: null,
          title: { contains: query.q, mode: 'insensitive' },
        },
      };
    }
    if (query.pillarId) {
      where.idea = {
        is: {
          ...where.idea?.is,
          pillarId: query.pillarId,
        },
      };
    }
    const versions = await this.prisma.contentChannelVersion.findMany({
      where,
      orderBy: [{ plannedDate: 'asc' }, { actualDate: 'asc' }, { id: 'asc' }],
      include: CONTENT_VERSION_INCLUDE,
      take: 500,
    });
    return {
      month: query.month,
      versions: versions.map(mapContentCalendarVersion),
    };
  }
}
