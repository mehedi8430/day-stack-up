import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { createHash } from 'node:crypto';
import type { Prisma } from '@prisma/client';
import type { AuthenticatedUser } from '../../auth/auth.types.js';
import {
  type ContentCalendarResult,
  CONTENT_IDEA_DUPLICATE_ERROR,
  CONTENT_PILLAR_NOT_FOUND_ERROR,
  type ContentChecklistItemDto,
  type ContentChannelsResult,
  type ContentGoalResult,
  type ContentIdeasResult,
  type ContentOverviewResult,
  type ContentPillarsResult,
  type ContentSetupResult,
  type ContentVersionsResult,
} from '../../common/api-contracts.js';
import { isValidTimeZone } from '../../common/timezone.js';
import { PrismaService } from '../../database/prisma.service.js';
import { SettingsService } from '../settings/settings.service.js';
import type { CreateContentIdeaDto } from './dto/create-content-idea.dto.js';
import type { CreateContentVersionsDto } from './dto/create-content-versions.dto.js';
import type { GetContentCalendarQueryDto } from './dto/get-content-calendar-query.dto.js';
import type { GetContentIdeasQueryDto } from './dto/get-content-ideas-query.dto.js';
import type { GetContentOverviewQueryDto } from './dto/get-content-overview-query.dto.js';
import type { GetContentResourcesQueryDto } from './dto/get-content-resources-query.dto.js';
import type {
  GetContentGoalQueryDto,
  SaveContentGoalDto,
} from './dto/save-content-goal.dto.js';
import type {
  SaveContentChannelDto,
  SaveContentChecklistDto,
  SaveContentPillarDto,
} from './dto/save-content-resource.dto.js';
import type { SaveContentResultsDto } from './dto/save-content-results.dto.js';
import type { SetupContentDto } from './dto/setup-content.dto.js';
import type { TransitionContentVersionDto } from './dto/transition-content-version.dto.js';
import type { UpdateContentVersionDto } from './dto/update-content-version.dto.js';
import {
  CONTENT_VERSION_INCLUDE,
  mapContentCalendarVersion,
  mapContentChannel,
  mapContentChecklistItem,
  mapContentIdea,
  mapContentPillar,
  mapContentVersion,
  mapContentWeeklyGoal,
} from './content.mapper.js';
import {
  addContentDays,
  decodeContentCursor,
  encodeContentCursor,
  getContentMonthRange,
  getDateKeyInTimeZone,
  getSaturdayWeekStart,
  normalizeContentName,
  parseContentDate,
  parseContentTime,
} from './content.utils.js';
import type { GetContentVersionsQueryDto } from './dto/get-content-versions-query.dto.js';

export const CONTENT_CHECKLIST_SEEDS = [
  'Accuracy',
  'One clear message',
  'Evidence',
  'Takeaway',
] as const;

const CONTENT_IDEA_INCLUDE = {
  evidenceLinks: true,
  pillar: { select: { id: true, name: true } },
} as const;

const CONTENT_VERSION_STATUSES = [
  'selected',
  'draft',
  'review',
  'scheduled',
  'published',
  'reviewed',
] as const;

const COMMON_METRIC_NAMES = new Set([
  'views',
  'impressions',
  'reactions',
  'comments',
  'shares',
  'clicks',
]);

const CONTENT_RESOURCE_ORDER = { id: 'asc' } as const;

function isUniqueConstraintError(error: unknown): boolean {
  return (
    error !== null &&
    typeof error === 'object' &&
    'code' in error &&
    error.code === 'P2002'
  );
}

function toUtcDate(value: string): Date {
  return new Date(`${value}T00:00:00.000Z`);
}

function isHttpUrl(value: string): boolean {
  try {
    return ['http:', 'https:'].includes(new URL(value).protocol);
  } catch {
    return false;
  }
}

function getRequestHash(ideaId: string, channelIds: string[]): string {
  return createHash('sha256')
    .update(JSON.stringify({ ideaId, channelIds }))
    .digest('hex');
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

function isVersionStatus(value: string): value is (typeof CONTENT_VERSION_STATUSES)[number] {
  return (CONTENT_VERSION_STATUSES as readonly string[]).includes(value);
}

@Injectable()
export class ContentService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly settingsService: SettingsService,
  ) {}

  async getChannels(
    user: AuthenticatedUser,
    query: GetContentResourcesQueryDto,
  ): Promise<ContentChannelsResult> {
    const records = await this.prisma.contentChannel.findMany({
      where: {
        userId: user.id,
        ...(query.includeArchived ? {} : { archivedAt: null }),
        ...(query.cursor ? { id: { gt: query.cursor } } : {}),
      },
      orderBy: CONTENT_RESOURCE_ORDER,
      take: query.pageSize + 1,
    });
    const hasMore = records.length > query.pageSize;
    const page = hasMore ? records.slice(0, query.pageSize) : records;

    return {
      channels: page.map(mapContentChannel),
      nextCursor: hasMore ? page.at(-1)?.id ?? null : null,
      pageSize: query.pageSize,
    };
  }

  async getPillars(
    user: AuthenticatedUser,
    query: GetContentResourcesQueryDto,
  ): Promise<ContentPillarsResult> {
    const records = await this.prisma.contentPillar.findMany({
      where: {
        userId: user.id,
        ...(query.includeArchived ? {} : { archivedAt: null }),
        ...(query.cursor ? { id: { gt: query.cursor } } : {}),
      },
      orderBy: CONTENT_RESOURCE_ORDER,
      take: query.pageSize + 1,
    });
    const hasMore = records.length > query.pageSize;
    const page = hasMore ? records.slice(0, query.pageSize) : records;

    return {
      pillars: page.map(mapContentPillar),
      nextCursor: hasMore ? page.at(-1)?.id ?? null : null,
      pageSize: query.pageSize,
    };
  }

  async getChecklist(
    user: AuthenticatedUser,
    query: GetContentResourcesQueryDto,
  ): Promise<{ checklist: ContentChecklistItemDto[]; nextCursor: string | null; pageSize: number }> {
    const cursor = query.cursor
      ? await this.prisma.contentChecklistItem.findFirst({
          where: { id: query.cursor, userId: user.id },
          select: { id: true, position: true },
        })
      : null;
    if (query.cursor && !cursor) {
      throw new BadRequestException('Invalid content cursor.');
    }
    const records = await this.prisma.contentChecklistItem.findMany({
      where: {
        userId: user.id,
        ...(query.includeArchived ? {} : { archivedAt: null }),
        ...(cursor
          ? {
              OR: [
                { position: { gt: cursor.position } },
                { position: cursor.position, id: { gt: cursor.id } },
              ],
            }
          : {}),
      },
      orderBy: [{ position: 'asc' }, { id: 'asc' }],
      take: query.pageSize + 1,
    });
    const hasMore = records.length > query.pageSize;
    const page = hasMore ? records.slice(0, query.pageSize) : records;
    return {
      checklist: page.map((item) => ({
        ...mapContentChecklistItem(item),
        archivedAt: item.archivedAt?.toISOString() ?? null,
      })),
      nextCursor: hasMore ? page.at(-1)?.id ?? null : null,
      pageSize: query.pageSize,
    };
  }

  async saveChannel(
    user: AuthenticatedUser,
    input: SaveContentChannelDto,
  ): Promise<{ channel: ReturnType<typeof mapContentChannel> }> {
    try {
      if (input.id) {
        const result = await this.prisma.contentChannel.updateMany({
          where: { id: input.id, userId: user.id },
          data: {
            name: input.name,
            nameNormalized: normalizeContentName(input.name),
            ...(input.profileUrl !== undefined
              ? { profileUrl: input.profileUrl ?? null }
              : {}),
          },
        });
        if (result.count === 0) throw new NotFoundException('Channel not found');
        const channel = await this.prisma.contentChannel.findFirst({
          where: { id: input.id, userId: user.id },
        });
        if (!channel) throw new NotFoundException('Channel not found');
        return { channel: mapContentChannel(channel) };
      }
      const channel = await this.prisma.contentChannel.create({
        data: {
          userId: user.id,
          name: input.name,
          nameNormalized: normalizeContentName(input.name),
          profileUrl: input.profileUrl ?? null,
        },
      });
      return { channel: mapContentChannel(channel) };
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      if (isUniqueConstraintError(error)) {
        throw new ConflictException('A channel with this name already exists.');
      }
      throw error;
    }
  }

  async savePillar(
    user: AuthenticatedUser,
    input: SaveContentPillarDto,
  ): Promise<{ pillar: ReturnType<typeof mapContentPillar> }> {
    try {
      if (input.id) {
        const result = await this.prisma.contentPillar.updateMany({
          where: { id: input.id, userId: user.id },
          data: {
            name: input.name,
            nameNormalized: normalizeContentName(input.name),
            ...(input.description !== undefined
              ? { description: input.description ?? null }
              : {}),
          },
        });
        if (result.count === 0) throw new NotFoundException('Pillar not found');
        const pillar = await this.prisma.contentPillar.findFirst({
          where: { id: input.id, userId: user.id },
        });
        if (!pillar) throw new NotFoundException('Pillar not found');
        return { pillar: mapContentPillar(pillar) };
      }
      const pillar = await this.prisma.contentPillar.create({
        data: {
          userId: user.id,
          name: input.name,
          nameNormalized: normalizeContentName(input.name),
          description: input.description ?? null,
        },
      });
      return { pillar: mapContentPillar(pillar) };
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      if (isUniqueConstraintError(error)) {
        throw new ConflictException('A pillar with this name already exists.');
      }
      throw error;
    }
  }

  async saveChecklistItem(
    user: AuthenticatedUser,
    input: SaveContentChecklistDto,
  ): Promise<{ item: ContentChecklistItemDto }> {
    try {
      if (input.id) {
        const result = await this.prisma.contentChecklistItem.updateMany({
          where: { id: input.id, userId: user.id },
          data: {
            label: input.label,
            labelNormalized: normalizeContentName(input.label),
            ...(input.position !== undefined ? { position: input.position } : {}),
          },
        });
        if (result.count === 0) {
          throw new NotFoundException('Checklist item not found');
        }
        const item = await this.prisma.contentChecklistItem.findFirst({
          where: { id: input.id, userId: user.id },
        });
        if (!item) throw new NotFoundException('Checklist item not found');
        return { item: mapContentChecklistItem(item) };
      }
      const last = await this.prisma.contentChecklistItem.findFirst({
        where: { userId: user.id },
        orderBy: { position: 'desc' },
        select: { position: true },
      });
      const item = await this.prisma.contentChecklistItem.create({
        data: {
          userId: user.id,
          label: input.label,
          labelNormalized: normalizeContentName(input.label),
          position: input.position ?? (last?.position ?? -1) + 1,
        },
      });
      return { item: mapContentChecklistItem(item) };
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      if (isUniqueConstraintError(error)) {
        throw new ConflictException(
          'A checklist item with this name already exists.',
        );
      }
      throw error;
    }
  }

  async setChannelArchived(
    user: AuthenticatedUser,
    id: string,
    archived: boolean,
  ): Promise<{ channel: ReturnType<typeof mapContentChannel> }> {
    const result = await this.prisma.contentChannel.updateMany({
      where: { id, userId: user.id, archivedAt: archived ? null : { not: null } },
      data: { archivedAt: archived ? new Date() : null },
    });
    if (result.count === 0) {
      const existing = await this.prisma.contentChannel.findFirst({
        where: { id, userId: user.id },
      });
      if (!existing) throw new NotFoundException('Channel not found');
    }
    const channel = await this.prisma.contentChannel.findFirst({
      where: { id, userId: user.id },
    });
    if (!channel) throw new NotFoundException('Channel not found');
    return { channel: mapContentChannel(channel) };
  }

  async setPillarArchived(
    user: AuthenticatedUser,
    id: string,
    archived: boolean,
  ): Promise<{ pillar: ReturnType<typeof mapContentPillar> }> {
    const result = await this.prisma.contentPillar.updateMany({
      where: { id, userId: user.id, archivedAt: archived ? null : { not: null } },
      data: { archivedAt: archived ? new Date() : null },
    });
    if (result.count === 0) {
      const existing = await this.prisma.contentPillar.findFirst({
        where: { id, userId: user.id },
      });
      if (!existing) throw new NotFoundException('Pillar not found');
    }
    const pillar = await this.prisma.contentPillar.findFirst({
      where: { id, userId: user.id },
    });
    if (!pillar) throw new NotFoundException('Pillar not found');
    return { pillar: mapContentPillar(pillar) };
  }

  async setChecklistItemArchived(
    user: AuthenticatedUser,
    id: string,
    archived: boolean,
  ): Promise<{ item: ContentChecklistItemDto }> {
    const result = await this.prisma.contentChecklistItem.updateMany({
      where: { id, userId: user.id, archivedAt: archived ? null : { not: null } },
      data: { archivedAt: archived ? new Date() : null },
    });
    if (result.count === 0) {
      const existing = await this.prisma.contentChecklistItem.findFirst({
        where: { id, userId: user.id },
      });
      if (!existing) throw new NotFoundException('Checklist item not found');
    }
    const item = await this.prisma.contentChecklistItem.findFirst({
      where: { id, userId: user.id },
    });
    if (!item) throw new NotFoundException('Checklist item not found');
    return { item: { ...mapContentChecklistItem(item), archivedAt: item.archivedAt?.toISOString() ?? null } };
  }

  async setup(
    user: AuthenticatedUser,
    input: SetupContentDto,
  ): Promise<ContentSetupResult> {
    const profile = await this.settingsService.getProfile(user);
    const timeZone = profile.timezone ?? input.timeZone;
    if (!timeZone || !isValidTimeZone(timeZone)) {
      throw new BadRequestException(
        'A valid IANA time zone is required to set up Content.',
      );
    }

    const effectiveWeekStart = getSaturdayWeekStart(
      getDateKeyInTimeZone(new Date(), timeZone),
    );

    return this.prisma.$transaction(async (transaction) => {
      await transaction.contentWeeklyGoal.createMany({
        data: [
          {
            userId: user.id,
            effectiveWeekStart,
            weeklyTarget: 2,
          },
        ],
        skipDuplicates: true,
      });

      await transaction.contentChecklistItem.createMany({
        data: CONTENT_CHECKLIST_SEEDS.map((label, position) => ({
          userId: user.id,
          label,
          labelNormalized: normalizeContentName(label),
          position,
        })),
        skipDuplicates: true,
      });

      const [goal, checklist] = await Promise.all([
        transaction.contentWeeklyGoal.findUnique({
          where: {
            userId_effectiveWeekStart: {
              userId: user.id,
              effectiveWeekStart,
            },
          },
        }),
        transaction.contentChecklistItem.findMany({
          where: { userId: user.id, archivedAt: null },
          orderBy: [{ position: 'asc' }, { id: 'asc' }],
        }),
      ]);

      if (!goal) {
        throw new Error('Content setup did not persist its weekly goal.');
      }

      return {
        goal: mapContentWeeklyGoal(goal),
        checklist: checklist.map(mapContentChecklistItem),
      };
    });
  }

  async getIdeas(
    user: AuthenticatedUser,
    query: GetContentIdeasQueryDto,
  ): Promise<ContentIdeasResult> {
    const where: Prisma.ContentIdeaWhereInput = {
      userId: user.id,
      ...(query.includeArchived ? {} : { archivedAt: null }),
    };

    if (query.q) {
      where.title = { contains: query.q, mode: 'insensitive' };
    }
    if (query.pillarId) where.pillarId = query.pillarId;

    const versionWhere: Prisma.ContentChannelVersionWhereInput = {
      userId: user.id,
      ...(query.includeArchived ? {} : { archivedAt: null }),
    };
    let hasVersionFilter = false;
    if (query.channelId) {
      versionWhere.channelId = query.channelId;
      hasVersionFilter = true;
    }
    if (query.status) {
      versionWhere.status = query.status;
      hasVersionFilter = true;
    }
    if (query.from || query.to) {
      const dateRange = {
        ...(query.from ? { gte: toUtcDate(query.from) } : {}),
        ...(query.to ? { lte: toUtcDate(query.to) } : {}),
      };
      versionWhere.OR = [
        { plannedDate: dateRange },
        { actualDate: dateRange },
      ];
      hasVersionFilter = true;
    }
    if (hasVersionFilter) where.versions = { some: versionWhere };

    if (query.cursor) {
      const cursor = decodeContentCursor(query.cursor);
      if (!cursor) throw new BadRequestException('Invalid content cursor.');
      where.OR = [
        { updatedAt: { lt: cursor.updatedAt } },
        {
          updatedAt: cursor.updatedAt,
          id: { lt: cursor.id },
        },
      ];
    }

    const records = await this.prisma.contentIdea.findMany({
      where,
      include: CONTENT_IDEA_INCLUDE,
      orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }],
      take: query.pageSize + 1,
    });
    const hasMore = records.length > query.pageSize;
    const page = hasMore ? records.slice(0, query.pageSize) : records;
    const lastRecord = page.at(-1);

    return {
      ideas: page.map(mapContentIdea),
      nextCursor:
        hasMore && lastRecord
          ? encodeContentCursor(lastRecord)
          : null,
      pageSize: query.pageSize,
    };
  }

  async createIdea(
    user: AuthenticatedUser,
    input: CreateContentIdeaDto,
  ): Promise<{ idea: ReturnType<typeof mapContentIdea> }> {
    const title = input.title.trim();
    const titleNormalized = normalizeContentName(title);

    if (input.pillarId) {
      const pillar = await this.prisma.contentPillar.findFirst({
        where: {
          id: input.pillarId,
          userId: user.id,
          archivedAt: null,
        },
        select: { id: true },
      });
      if (!pillar) {
        throw new NotFoundException(CONTENT_PILLAR_NOT_FOUND_ERROR);
      }
    }

    try {
      const idea = await this.prisma.contentIdea.create({
        data: {
          userId: user.id,
          title,
          titleNormalized,
          brief: input.brief?.trim() || null,
          evidenceNote: input.evidenceNote?.trim() || null,
          pillarId: input.pillarId ?? null,
          evidenceLinks: {
            create: input.evidenceLinks.map(({ url, label }) => ({
              url,
              label: label?.trim() || null,
            })),
          },
        },
        include: CONTENT_IDEA_INCLUDE,
      });

      return { idea: mapContentIdea(idea) };
    } catch (error) {
      if (isUniqueConstraintError(error)) {
        throw new ConflictException(CONTENT_IDEA_DUPLICATE_ERROR);
      }
      throw error;
    }
  }

  async updateIdea(
    user: AuthenticatedUser,
    id: string,
    input: CreateContentIdeaDto,
  ): Promise<{ idea: ReturnType<typeof mapContentIdea> }> {
    if (input.pillarId) {
      const pillar = await this.prisma.contentPillar.findFirst({
        where: { id: input.pillarId, userId: user.id, archivedAt: null },
        select: { id: true },
      });
      if (!pillar) throw new NotFoundException(CONTENT_PILLAR_NOT_FOUND_ERROR);
    }

    try {
      return await this.prisma.$transaction(async (transaction) => {
        const updated = await transaction.contentIdea.updateMany({
          where: { id, userId: user.id, archivedAt: null },
          data: {
            title: input.title.trim(),
            titleNormalized: normalizeContentName(input.title),
            brief: input.brief?.trim() || null,
            evidenceNote: input.evidenceNote?.trim() || null,
            pillarId: input.pillarId ?? null,
          },
        });
        if (updated.count === 0) throw new NotFoundException('Idea not found');
        await transaction.contentEvidenceLink.deleteMany({
          where: { contentIdeaId: id },
        });
        if (input.evidenceLinks.length > 0) {
          await transaction.contentEvidenceLink.createMany({
            data: input.evidenceLinks.map(({ url, label }) => ({
              contentIdeaId: id,
              url,
              label: label?.trim() || null,
            })),
          });
        }
        const idea = await transaction.contentIdea.findFirst({
          where: { id, userId: user.id, archivedAt: null },
          include: CONTENT_IDEA_INCLUDE,
        });
        if (!idea) throw new NotFoundException('Idea not found');
        return { idea: mapContentIdea(idea) };
      });
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      if (isUniqueConstraintError(error)) {
        throw new ConflictException(CONTENT_IDEA_DUPLICATE_ERROR);
      }
      throw error;
    }
  }

  async setIdeaArchived(
    user: AuthenticatedUser,
    id: string,
    archived: boolean,
  ): Promise<{ idea: ReturnType<typeof mapContentIdea> }> {
    const result = await this.prisma.contentIdea.updateMany({
      where: { id, userId: user.id, archivedAt: archived ? null : { not: null } },
      data: { archivedAt: archived ? new Date() : null },
    });
    if (result.count === 0) {
      const existing = await this.prisma.contentIdea.findFirst({
        where: { id, userId: user.id },
        include: CONTENT_IDEA_INCLUDE,
      });
      if (!existing) throw new NotFoundException('Idea not found');
    }
    const idea = await this.prisma.contentIdea.findFirst({
      where: { id, userId: user.id },
      include: CONTENT_IDEA_INCLUDE,
    });
    if (!idea) throw new NotFoundException('Idea not found');
    return { idea: mapContentIdea(idea) };
  }

  async createVersions(
    user: AuthenticatedUser,
    ideaId: string,
    input: CreateContentVersionsDto,
  ): Promise<{ versions: ReturnType<typeof mapContentVersion>[] }> {
    const requestHash = getRequestHash(ideaId, input.channelIds);
    const now = new Date();
    try {
      return await this.prisma.$transaction(
        async (transaction) => {
          const previous = await transaction.contentBulkCreateRequest.findUnique({
            where: {
              userId_idempotencyKey: {
                userId: user.id,
                idempotencyKey: input.idempotencyKey,
              },
            },
          });
          if (previous && previous.expiresAt > now) {
            if (previous.requestHash !== requestHash) {
              throw new ConflictException(
                'This idempotency key was already used for a different request.',
              );
            }
            const versions = await transaction.contentChannelVersion.findMany({
              where: {
                id: { in: previous.createdVersionIds },
                userId: user.id,
                idea: { is: { userId: user.id } },
                channel: { is: { userId: user.id } },
              },
              include: CONTENT_VERSION_INCLUDE,
            });
            return { versions: versions.map(mapContentVersion) };
          }
          if (previous) {
            await transaction.contentBulkCreateRequest.delete({
              where: { id: previous.id },
            });
          }

          const idea = await transaction.contentIdea.findFirst({
            where: { id: ideaId, userId: user.id, archivedAt: null },
            select: { id: true },
          });
          if (!idea) throw new NotFoundException('Idea not found');

          const channels = await transaction.contentChannel.findMany({
            where: {
              id: { in: input.channelIds },
              userId: user.id,
              archivedAt: null,
            },
            select: { id: true },
          });
          if (channels.length !== input.channelIds.length) {
            throw new NotFoundException('One or more channels are not available.');
          }

          const used = await transaction.contentChannelVersion.findMany({
            where: {
              userId: user.id,
              ideaId,
              channelId: { in: input.channelIds },
            },
            select: { channelId: true },
          });
          if (used.length > 0) {
            throw new ConflictException(
              'A channel version already exists for this idea.',
            );
          }

          const checklist = await transaction.contentChecklistItem.findMany({
            where: { userId: user.id, archivedAt: null },
            orderBy: [{ position: 'asc' }, { id: 'asc' }],
          });

          const request = await transaction.contentBulkCreateRequest.create({
            data: {
              userId: user.id,
              idempotencyKey: input.idempotencyKey,
              requestHash,
              createdVersionIds: [],
              expiresAt: addContentDays(now, 1),
            },
          });
          const ids: string[] = [];
          for (const channelId of input.channelIds) {
            const version = await transaction.contentChannelVersion.create({
              data: {
                userId: user.id,
                ideaId,
                channelId,
                status: 'selected',
              },
              select: { id: true },
            });
            ids.push(version.id);
            if (checklist.length > 0) {
              await transaction.contentVersionChecklist.createMany({
                data: checklist.map((item) => ({
                  channelVersionId: version.id,
                  checklistItemId: item.id,
                  label: item.label,
                  position: item.position,
                })),
              });
            }
          }
          await transaction.contentBulkCreateRequest.update({
            where: { id: request.id },
            data: { createdVersionIds: ids },
          });
          const versions = await transaction.contentChannelVersion.findMany({
            where: {
              id: { in: ids },
              userId: user.id,
              idea: { is: { userId: user.id } },
              channel: { is: { userId: user.id } },
            },
            include: CONTENT_VERSION_INCLUDE,
          });
          const order = new Map(ids.map((id, index) => [id, index]));
          versions.sort((a, b) => (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0));
          return { versions: versions.map(mapContentVersion) };
        },
        { isolationLevel: 'Serializable' },
      );
    } catch (error) {
      if (error instanceof ConflictException || error instanceof NotFoundException) {
        throw error;
      }
      if (isUniqueConstraintError(error)) {
        const previous = await this.prisma.contentBulkCreateRequest.findUnique({
          where: {
            userId_idempotencyKey: {
              userId: user.id,
              idempotencyKey: input.idempotencyKey,
            },
          },
        });
        if (previous && previous.expiresAt > new Date()) {
          if (previous.requestHash !== requestHash) {
            throw new ConflictException(
              'This idempotency key was already used for a different request.',
            );
          }
          const versions = await this.prisma.contentChannelVersion.findMany({
            where: {
              id: { in: previous.createdVersionIds },
              userId: user.id,
              idea: { is: { userId: user.id } },
              channel: { is: { userId: user.id } },
            },
            include: CONTENT_VERSION_INCLUDE,
          });
          return { versions: versions.map(mapContentVersion) };
        }
        throw new ConflictException(
          'A channel version already exists for this idea.',
        );
      }
      throw error;
    }
  }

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
      where.OR = [{ plannedDate: dateRange }, { actualDate: dateRange }];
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

  private async getEffectiveTimeZone(
    user: AuthenticatedUser,
    requestedTimeZone?: string,
  ): Promise<string> {
    const profile = await this.settingsService.getProfile(user);
    const timeZone = profile.timezone ?? requestedTimeZone;
    if (!timeZone || !isValidTimeZone(timeZone)) {
      throw new BadRequestException(
        'A valid IANA time zone is required for this request.',
      );
    }
    return timeZone;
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
      ? await this.getEffectiveTimeZone(user, input.timeZone)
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
      (current.status === 'published' || current.status === 'reviewed') &&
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
      (current.status === 'published' || current.status === 'reviewed') &&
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
      (current.status === 'published' || current.status === 'reviewed') &&
      input.status !== current.status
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
    if (input.status === 'published' || input.status === 'reviewed') {
      if (!actualDate || !postUrl || !isHttpUrl(postUrl)) {
        throw new BadRequestException(
          'Publishing needs an actual date and an HTTP or HTTPS post URL.',
        );
      }
    }
    if (input.status === 'reviewed' && !learningNote) {
      throw new BadRequestException(
        'Add a learning note before marking this version reviewed.',
      );
    }

    const isSettingDate =
      (input.plannedDate !== undefined && input.plannedDate !== null) ||
      (input.actualDate !== undefined && input.actualDate !== null);
    const timeZone = isSettingDate
      ? await this.getEffectiveTimeZone(user, input.timeZone)
      : current.timeZone;
    const reviewDueDate =
      (input.status === 'published' || input.status === 'reviewed') &&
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
        ...(input.status === 'reviewed' ? { reviewedAt: new Date() } : {}),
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
      version.status === 'reviewed' &&
      input.learningNote !== undefined &&
      !input.learningNote?.trim()
    ) {
      throw new BadRequestException(
        'A reviewed version must keep its learning note.',
      );
    }

    await this.prisma.$transaction(async (transaction) => {
      await transaction.contentVersionMetric.deleteMany({
        where: { channelVersionId: id },
      });
      if (input.metrics.length > 0) {
        await transaction.contentVersionMetric.createMany({
          data: input.metrics.map(({ name, value }) => ({
            channelVersionId: id,
            name: name.trim(),
            normalizedName: normalizeContentName(name),
            value,
          })),
        });
      }
      const updated = await transaction.contentChannelVersion.updateMany({
        where: { id, userId: user.id, revision: version.revision },
        data: {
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
    });
    return this.getVersion(user, id);
  }

  async setVersionChecklist(
    user: AuthenticatedUser,
    id: string,
    itemId: string,
    checked: boolean,
  ): Promise<{ item: { itemId: string; checked: boolean } }> {
    const assigned = await this.prisma.contentVersionChecklist.findFirst({
      where: {
        channelVersionId: id,
        checklistItemId: itemId,
        channelVersion: {
          is: {
            userId: user.id,
            archivedAt: null,
            idea: { is: { userId: user.id, archivedAt: null } },
          },
        },
        checklistItem: { is: { userId: user.id } },
      },
      select: { checklistItemId: true },
    });
    if (!assigned) {
      throw new NotFoundException(
        'Version or checklist item not found.',
      );
    }
    await this.prisma.contentVersionChecklist.update({
      where: {
        channelVersionId_checklistItemId: {
          channelVersionId: id,
          checklistItemId: itemId,
        },
      },
      data: { checked },
    });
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
    const timeZone = await this.getEffectiveTimeZone(user, query.timeZone);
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
    const timeZone = await this.getEffectiveTimeZone(user, input.timeZone);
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
    const timeZone = await this.getEffectiveTimeZone(user, query.timeZone);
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
    await this.getEffectiveTimeZone(user, query.timeZone);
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
