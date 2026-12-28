import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type { Prisma } from '@prisma/client';
import type { AuthenticatedUser } from '../../auth/auth.types.js';
import type { ContentVersionsResult } from '../../common/api-contracts.js';
import { PrismaService } from '../../database/prisma.service.js';
import { SettingsService } from '../settings/settings.service.js';
import type { GetContentVersionsQueryDto } from './dto/get-content-versions-query.dto.js';
import type { SaveContentResultsDto } from './dto/save-content-results.dto.js';
import type { TransitionContentVersionDto } from './dto/transition-content-version.dto.js';
import type { UpdateContentVersionDto } from './dto/update-content-version.dto.js';
import {
  CONTENT_VERSION_INCLUDE,
  mapContentVersion,
} from './content.mapper.js';
import {
  addContentDays,
  decodeContentCursor,
  encodeContentCursor,
  normalizeContentName,
  parseContentDate,
  parseContentTime,
  parseContentVersionChecklist,
} from './content.utils.js';
import {
  getEffectiveContentTimeZone,
  toUtcDate,
} from './content.helpers.js';

const CONTENT_VERSION_STATUSES = [
  'selected',
  'draft',
  'review',
  'scheduled',
  'published',
  'analyzed',
] as const;

const COMMON_METRIC_NAMES = new Set([
  'views',
  'impressions',
  'reactions',
  'comments',
  'shares',
  'clicks',
]);

function isHttpUrl(value: string): boolean {
  try {
    return ['http:', 'https:'].includes(new URL(value).protocol);
  } catch {
    return false;
  }
}

function getMetricNameError(metrics: SaveContentResultsDto['metrics']): string | null {
  const seen = new Set<string>();
  for (const metric of metrics) {
    const normalizedName = normalizeContentName(metric.name);
    if (seen.has(normalizedName)) return 'Metric names must be unique.';
    seen.add(normalizedName);
    if (
      COMMON_METRIC_NAMES.has(normalizedName) &&
      !Number.isInteger(metric.value)
    ) {
      return `${metric.name} must be a whole number.`;
    }
  }
  return null;
}

function isVersionStatus(
  value: string,
): value is (typeof CONTENT_VERSION_STATUSES)[number] {
  return (CONTENT_VERSION_STATUSES as readonly string[]).includes(value);
}

@Injectable()
export class ContentVersionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly settingsService: SettingsService,
  ) {}

  async getVersions(
    user: AuthenticatedUser,
    query: GetContentVersionsQueryDto,
  ): Promise<ContentVersionsResult> {
    const where: Prisma.ContentChannelVersionWhereInput = {
      userId: user.id,
      ...(query.includeArchived ? {} : { archivedAt: null }),
      idea: {
        is: {
          userId: user.id,
          ...(query.includeArchived ? {} : { archivedAt: null }),
        },
      },
      channel: { is: { userId: user.id } },
    };
    if (query.ideaId) where.ideaId = query.ideaId;
    if (query.channelId) where.channelId = query.channelId;
    if (query.status) where.status = query.status;
    if (query.q) {
      where.idea = {
        is: {
          userId: user.id,
          ...(query.includeArchived ? {} : { archivedAt: null }),
          title: { contains: query.q, mode: 'insensitive' },
        },
      };
    }
    if (query.pillarId) {
      where.idea = {
        is: {
          ...where.idea?.is,
          ...(query.includeArchived ? {} : { archivedAt: null }),
          pillarId: query.pillarId,
        },
      };
    }
    if (query.from || query.to) {
      const dateRange = {
        ...(query.from ? { gte: toUtcDate(query.from) } : {}),
        ...(query.to ? { lte: toUtcDate(query.to) } : {}),
      };
      where.OR = [
        {
          status: { in: ['selected', 'draft', 'review', 'scheduled'] },
          plannedDate: dateRange,
        },
        {
          status: { in: ['published', 'analyzed'] },
          actualDate: dateRange,
        },
      ];
    }
    if (query.cursor) {
      const cursor = decodeContentCursor(query.cursor);
      if (!cursor) throw new BadRequestException('Invalid content cursor.');
      where.AND = [
        {
          OR: [
            { updatedAt: { lt: cursor.updatedAt } },
            { updatedAt: cursor.updatedAt, id: { lt: cursor.id } },
          ],
        },
      ];
    }
    const records = await this.prisma.contentChannelVersion.findMany({
      where,
      orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }],
      include: CONTENT_VERSION_INCLUDE,
      take: query.pageSize + 1,
    });
    const hasMore = records.length > query.pageSize;
    const page = hasMore ? records.slice(0, query.pageSize) : records;
    const last = page.at(-1);
    return {
      versions: page.map(mapContentVersion),
      nextCursor: hasMore && last ? encodeContentCursor(last) : null,
      pageSize: query.pageSize,
    };
  }

  async getVersion(
    user: AuthenticatedUser,
    id: string,
  ): Promise<{ version: ReturnType<typeof mapContentVersion> }> {
    const version = await this.prisma.contentChannelVersion.findFirst({
      where: {
        id,
        userId: user.id,
        archivedAt: null,
        idea: { is: { userId: user.id, archivedAt: null } },
        channel: { is: { userId: user.id } },
      },
      include: CONTENT_VERSION_INCLUDE,
    });
    if (!version) throw new NotFoundException('Content version not found');
    return { version: mapContentVersion(version) };
  }

  async updateVersion(
    user: AuthenticatedUser,
    id: string,
    input: UpdateContentVersionDto,
  ): Promise<{ version: ReturnType<typeof mapContentVersion> }> {
    const current = await this.prisma.contentChannelVersion.findFirst({
      where: {
        id,
        userId: user.id,
        archivedAt: null,
        idea: { is: { userId: user.id, archivedAt: null } },
        channel: { is: { userId: user.id } },
      },
      select: {
        id: true,
        revision: true,
        status: true,
        actualDate: true,
        reviewDueDate: true,
        reviewDueDateOverridden: true,
      },
    });
    if (!current) throw new NotFoundException('Content version not found');
    if (current.revision !== input.expectedRevision) {
      throw new ConflictException('This draft changed. Load the latest version before saving.');
    }

    const isSettingDate =
      (input.plannedDate !== undefined && input.plannedDate !== null) ||
      (input.actualDate !== undefined && input.actualDate !== null);
    const timeZone = isSettingDate
      ? await getEffectiveContentTimeZone(
          this.settingsService,
          user,
          input.timeZone,
        )
      : undefined;
    const nextActualDate = input.actualDate !== undefined
      ? parseContentDate(input.actualDate)
      : current.actualDate;
    const manualReviewDate = input.reviewDueDate !== undefined;
    const reviewDueDate = manualReviewDate
      ? parseContentDate(input.reviewDueDate)
      : !current.reviewDueDateOverridden && input.actualDate !== undefined
        ? nextActualDate
          ? addContentDays(nextActualDate, 7)
          : null
        : current.reviewDueDate;

    if (
      reviewDueDate &&
      nextActualDate &&
      reviewDueDate < nextActualDate
    ) {
      throw new BadRequestException(
        'A review date cannot precede the publication date.',
      );
    }
    if (
      (current.status === 'published' || current.status === 'analyzed') &&
      (!nextActualDate || (input.postUrl !== undefined && !input.postUrl))
    ) {
      throw new BadRequestException(
        'Published versions must keep their publication date and post URL.',
      );
    }
    if (current.status === 'scheduled' && input.plannedDate !== undefined && !input.plannedDate) {
      throw new BadRequestException('A scheduled version needs a planned date.');
    }
    if (
      (current.status === 'published' || current.status === 'analyzed') &&
      manualReviewDate &&
      !reviewDueDate
    ) {
      throw new BadRequestException('A published version needs a review date.');
    }

    const updated = await this.prisma.contentChannelVersion.updateMany({
      where: { id, userId: user.id, revision: input.expectedRevision },
      data: {
        ...(input.format !== undefined
          ? { format: input.format?.trim() || null }
          : {}),
        ...(input.draftText !== undefined ? { draftText: input.draftText } : {}),
        ...(input.plannedDate !== undefined
          ? { plannedDate: parseContentDate(input.plannedDate) }
          : {}),
        ...(input.plannedTime !== undefined
          ? { plannedTime: parseContentTime(input.plannedTime) }
          : {}),
        ...(input.actualDate !== undefined
          ? { actualDate: nextActualDate }
          : {}),
        ...(input.actualTime !== undefined
          ? { actualTime: parseContentTime(input.actualTime) }
          : {}),
        ...(timeZone ? { timeZone } : {}),
        ...(input.postUrl !== undefined
          ? { postUrl: input.postUrl?.trim() || null }
          : {}),
        ...(manualReviewDate
          ? { reviewDueDate, reviewDueDateOverridden: true }
          : !current.reviewDueDateOverridden && input.actualDate !== undefined
            ? { reviewDueDate }
            : {}),
        ...(input.learningNote !== undefined
          ? { learningNote: input.learningNote?.trim() || null }
          : {}),
        revision: { increment: 1 },
      },
    });
    if (updated.count === 0) {
      throw new ConflictException('This draft changed. Load the latest version before saving.');
    }
    return this.getVersion(user, id);
  }

  async transitionVersion(
    user: AuthenticatedUser,
    id: string,
    input: TransitionContentVersionDto,
  ): Promise<{ version: ReturnType<typeof mapContentVersion> }> {
    const current = await this.prisma.contentChannelVersion.findFirst({
      where: {
        id,
        userId: user.id,
        archivedAt: null,
        idea: { is: { userId: user.id, archivedAt: null } },
        channel: { is: { userId: user.id } },
      },
      select: {
        id: true,
        revision: true,
        status: true,
        plannedDate: true,
        plannedTime: true,
        actualDate: true,
        actualTime: true,
        timeZone: true,
        postUrl: true,
        reviewDueDate: true,
        reviewDueDateOverridden: true,
        learningNote: true,
      },
    });
    if (!current) throw new NotFoundException('Content version not found');
    if (!isVersionStatus(current.status)) {
      throw new ConflictException('This version has an unknown workflow stage.');
    }
    if (
      (current.status === 'published' || current.status === 'analyzed') &&
      input.status !== current.status &&
      !(current.status === 'published' && input.status === 'analyzed')
    ) {
      throw new ConflictException('Published versions cannot return to an earlier stage.');
    }

    const plannedDate = input.plannedDate !== undefined
      ? parseContentDate(input.plannedDate)
      : current.plannedDate;
    const actualDate = input.actualDate !== undefined
      ? parseContentDate(input.actualDate)
      : current.actualDate;
    const plannedTime = input.plannedTime !== undefined
      ? parseContentTime(input.plannedTime)
      : current.plannedTime;
    const actualTime = input.actualTime !== undefined
      ? parseContentTime(input.actualTime)
      : current.actualTime;
    const postUrl = input.postUrl !== undefined
      ? input.postUrl?.trim() || null
      : current.postUrl;
    const learningNote = input.learningNote !== undefined
      ? input.learningNote?.trim() || null
      : current.learningNote;

    if (input.status === 'scheduled' && !plannedDate) {
      throw new BadRequestException('A scheduled version needs a planned date.');
    }
    if (input.status === 'published' || input.status === 'analyzed') {
      if (!actualDate || !postUrl || !isHttpUrl(postUrl)) {
        throw new BadRequestException(
          'Publishing needs an actual date and an HTTP or HTTPS post URL.',
        );
      }
    }
    if (input.status === 'analyzed' && !learningNote) {
      throw new BadRequestException(
        'Add a learning note before marking this version reviewed.',
      );
    }

    const isSettingDate =
      (input.plannedDate !== undefined && input.plannedDate !== null) ||
      (input.actualDate !== undefined && input.actualDate !== null);
    const timeZone = isSettingDate
      ? await getEffectiveContentTimeZone(
          this.settingsService,
          user,
          input.timeZone,
        )
      : current.timeZone;
    const reviewDueDate =
      (input.status === 'published' || input.status === 'analyzed') &&
      actualDate &&
      !current.reviewDueDateOverridden
        ? addContentDays(actualDate, 7)
        : current.reviewDueDate;

    if (reviewDueDate && actualDate && reviewDueDate < actualDate) {
      throw new BadRequestException(
        'A review date cannot precede the publication date.',
      );
    }

    const updated = await this.prisma.contentChannelVersion.updateMany({
      where: {
        id,
        userId: user.id,
        revision: current.revision,
        status: current.status,
      },
      data: {
        status: input.status,
        plannedDate,
        plannedTime,
        actualDate,
        actualTime,
        timeZone,
        postUrl,
        learningNote,
        reviewDueDate,
        ...(input.status === 'analyzed' ? { reviewedAt: new Date() } : {}),
        revision: { increment: 1 },
      },
    });
    if (updated.count === 0) {
      throw new ConflictException('This version changed. Load it again before continuing.');
    }
    return this.getVersion(user, id);
  }

  async saveResults(
    user: AuthenticatedUser,
    id: string,
    input: SaveContentResultsDto,
  ): Promise<{ version: ReturnType<typeof mapContentVersion> }> {
    const version = await this.prisma.contentChannelVersion.findFirst({
      where: {
        id,
        userId: user.id,
        archivedAt: null,
        idea: { is: { userId: user.id, archivedAt: null } },
        channel: { is: { userId: user.id } },
      },
      select: { id: true, revision: true, status: true },
    });
    if (!version) throw new NotFoundException('Content version not found');
    const metricNameError = getMetricNameError(input.metrics);
    if (metricNameError) throw new BadRequestException(metricNameError);
    if (
      version.status === 'analyzed' &&
      input.learningNote !== undefined &&
      !input.learningNote?.trim()
    ) {
      throw new BadRequestException(
        'A reviewed version must keep its learning note.',
      );
    }

    const updated = await this.prisma.contentChannelVersion.updateMany({
      where: { id, userId: user.id, revision: version.revision },
      data: {
        metrics: input.metrics
          .map(({ name, value }) => ({
            id: randomUUID(),
            name: name.trim(),
            normalizedName: normalizeContentName(name),
            value,
          }))
          .sort((a, b) => a.normalizedName.localeCompare(b.normalizedName)),
        ...(input.learningNote !== undefined
          ? { learningNote: input.learningNote?.trim() || null }
          : {}),
        revision: { increment: 1 },
      },
    });
    if (updated.count === 0) {
      throw new ConflictException(
        'This version changed. Load it again before saving results.',
      );
    }
    return this.getVersion(user, id);
  }

  async setVersionChecklist(
    user: AuthenticatedUser,
    id: string,
    itemId: string,
    checked: boolean,
  ): Promise<{ item: { itemId: string; checked: boolean } }> {
    const version = await this.prisma.contentChannelVersion.findFirst({
      where: {
        id,
        userId: user.id,
        archivedAt: null,
        idea: { is: { userId: user.id, archivedAt: null } },
        channel: { is: { userId: user.id } },
      },
      select: { id: true, checklist: true },
    });
    if (!version) {
      throw new NotFoundException('Version or checklist item not found.');
    }
    const checklist = parseContentVersionChecklist(version.checklist);
    const itemIndex = checklist.findIndex((item) => item.itemId === itemId);
    if (itemIndex === -1) {
      throw new NotFoundException('Version or checklist item not found.');
    }
    const nextChecklist = checklist.map((item) => ({
      itemId: item.itemId,
      label: item.label,
      position: item.position,
      checked: item.itemId === itemId ? checked : item.checked,
    }));
    const updated = await this.prisma.contentChannelVersion.updateMany({
      where: {
        id,
        userId: user.id,
        archivedAt: null,
        idea: { is: { userId: user.id, archivedAt: null } },
        channel: { is: { userId: user.id } },
      },
      data: { checklist: nextChecklist },
    });
    if (updated.count === 0) {
      throw new NotFoundException('Version or checklist item not found.');
    }
    return { item: { itemId, checked } };
  }

  async setVersionArchived(
    user: AuthenticatedUser,
    id: string,
    archived: boolean,
  ): Promise<{ version: ReturnType<typeof mapContentVersion> }> {
    const result = await this.prisma.contentChannelVersion.updateMany({
      where: { id, userId: user.id, archivedAt: archived ? null : { not: null } },
      data: { archivedAt: archived ? new Date() : null, revision: { increment: 1 } },
    });
    if (result.count === 0) {
      const existing = await this.prisma.contentChannelVersion.findFirst({
        where: {
          id,
          userId: user.id,
          idea: { is: { userId: user.id } },
          channel: { is: { userId: user.id } },
        },
        include: CONTENT_VERSION_INCLUDE,
      });
      if (!existing) throw new NotFoundException('Content version not found');
    }
    const version = await this.prisma.contentChannelVersion.findFirst({
      where: {
        id,
        userId: user.id,
        idea: { is: { userId: user.id } },
        channel: { is: { userId: user.id } },
      },
      include: CONTENT_VERSION_INCLUDE,
    });
    if (!version) throw new NotFoundException('Content version not found');
    return { version: mapContentVersion(version) };
  }
}