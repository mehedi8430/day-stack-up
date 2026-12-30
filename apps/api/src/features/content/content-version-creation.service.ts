import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import type { AuthenticatedUser } from '../../auth/auth.types.js';
import {
  CONTENT_IDEA_DUPLICATE_ERROR,
  CONTENT_PILLAR_NOT_FOUND_ERROR,
  type ContentIdeaDto,
  type ContentVersionDto,
} from '../../common/api-contracts.js';
import { PrismaService } from '../../database/prisma.service.js';
import { SettingsService } from '../settings/settings.service.js';
import type { CreateContentVersionsDto } from './dto/create-content-versions.dto.js';
import type { CreatePublishedContentDto } from './dto/create-published-content.dto.js';
import {
  CONTENT_VERSION_INCLUDE,
  mapContentIdea,
  mapContentVersion,
} from './content.mapper.js';
import {
  addContentDays,
  normalizeContentName,
  parseContentDate,
  parseContentTime,
} from './content.utils.js';
import {
  getEffectiveContentTimeZone,
  isUniqueConstraintError,
} from './content.helpers.js';

type ContentVersionWithRelations = Prisma.ContentChannelVersionGetPayload<{
  include: typeof CONTENT_VERSION_INCLUDE;
}>;

function matchesPublishedRequest(
  version: ContentVersionWithRelations,
  input: CreatePublishedContentDto,
): boolean {
  const actualDate = parseContentDate(input.actualDate);
  const actualTime = parseContentTime(input.actualTime);
  return (
    version.status === 'published' &&
    version.channelId === input.channelId &&
    version.idea.titleNormalized === normalizeContentName(input.title) &&
    version.actualDate?.getTime() === actualDate?.getTime() &&
    version.actualTime?.getTime() === actualTime?.getTime() &&
    version.postUrl === input.postUrl.trim() &&
    version.format === (input.format?.trim() || null) &&
    version.idea.brief === (input.brief?.trim() || null) &&
    version.idea.pillarId === (input.pillarId ?? null)
  );
}

type CreatedVersionStatus = 'selected' | 'scheduled';

function matchesVersionRequest(
  versions: Array<{
    ideaId: string;
    channelId: string;
    status: string;
    plannedDate: Date | null;
  }>,
  ideaId: string,
  channelIds: string[],
  status: CreatedVersionStatus,
  plannedDate: Date | null,
): boolean {
  if (versions.length !== channelIds.length) return false;
  if (!versions.every((version) => version.ideaId === ideaId)) return false;
  const existingChannels = new Set(
    versions.map((version) => version.channelId),
  );
  if (!channelIds.every((channelId) => existingChannels.has(channelId))) {
    return false;
  }
  return versions.every(
    (version) =>
      version.status === status &&
      (version.plannedDate?.getTime() ?? null) ===
      (plannedDate?.getTime() ?? null),
  );
}

function sortVersionsForChannels<T extends { channelId: string }>(
  versions: T[],
  channelIds: string[],
): T[] {
  const order = new Map(
    channelIds.map((channelId, index) => [channelId, index]),
  );
  return [...versions].sort(
    (a, b) => (order.get(a.channelId) ?? 0) - (order.get(b.channelId) ?? 0),
  );
}

@Injectable()
export class ContentVersionCreationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly settingsService: SettingsService,
  ) { }

  async createVersions(
    user: AuthenticatedUser,
    ideaId: string,
    input: CreateContentVersionsDto,
  ): Promise<{ versions: ReturnType<typeof mapContentVersion>[] }> {
    const activeSince = addContentDays(new Date(), -1);
    const plannedDate = input.plannedDate
      ? parseContentDate(input.plannedDate)
      : null;
    if (plannedDate && Number.isNaN(plannedDate.getTime())) {
      throw new BadRequestException('Date must use YYYY-MM-DD.');
    }
    const status: CreatedVersionStatus = plannedDate ? 'scheduled' : 'selected';
    const timeZone = plannedDate
      ? await getEffectiveContentTimeZone(
        this.settingsService,
        user,
        input.timeZone,
      )
      : null;
    try {
      return await this.prisma.$transaction(
        async (transaction) => {
          const previous = await transaction.contentChannelVersion.findMany({
            where: {
              userId: user.id,
              creationKey: input.idempotencyKey,
            },
            include: CONTENT_VERSION_INCLUDE,
          });
          const activePrevious = previous.filter(
            (version) => version.createdAt >= activeSince,
          );
          if (activePrevious.length < previous.length) {
            await transaction.contentChannelVersion.updateMany({
              where: {
                userId: user.id,
                creationKey: input.idempotencyKey,
                createdAt: { lt: activeSince },
              },
              data: { creationKey: null },
            });
          }
          if (activePrevious.length > 0) {
            if (
              !matchesVersionRequest(
                activePrevious,
                ideaId,
                input.channelIds,
                status,
                plannedDate,
              )
            ) {
              throw new ConflictException(
                'This idempotency key was already used for a different request.',
              );
            }
            return {
              versions: sortVersionsForChannels(
                activePrevious,
                input.channelIds,
              ).map(mapContentVersion),
            };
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
          const checklistSnapshot = checklist.map((item) => ({
            itemId: item.id,
            label: item.label,
            position: item.position,
            checked: false,
          }));

          const versions = [];
          for (const channelId of input.channelIds) {
            const version = await transaction.contentChannelVersion.create({
              data: {
                userId: user.id,
                ideaId,
                channelId,
                status,
                ...(plannedDate ? { plannedDate, timeZone } : {}),
                creationKey: input.idempotencyKey,
                checklist: checklistSnapshot,
              },
              include: CONTENT_VERSION_INCLUDE,
            });
            versions.push(version);
          }
          return { versions: versions.map(mapContentVersion) };
        },
        { isolationLevel: 'Serializable' },
      );
    } catch (error) {
      if (error instanceof ConflictException || error instanceof NotFoundException) {
        throw error;
      }
      if (isUniqueConstraintError(error)) {
        const previous = await this.prisma.contentChannelVersion.findMany({
          where: { userId: user.id, creationKey: input.idempotencyKey },
          include: CONTENT_VERSION_INCLUDE,
        });
        const activePrevious = previous.filter(
          (version) => version.createdAt >= activeSince,
        );
        if (activePrevious.length > 0) {
          if (
            !matchesVersionRequest(
              activePrevious,
              ideaId,
              input.channelIds,
              status,
              plannedDate,
            )
          ) {
            throw new ConflictException(
              'This idempotency key was already used for a different request.',
            );
          }
          return {
            versions: sortVersionsForChannels(
              activePrevious,
              input.channelIds,
            ).map(mapContentVersion),
          };
        }
        throw new ConflictException(
          'A channel version already exists for this idea.',
        );
      }
      throw error;
    }
  }

  async createPublishedContent(
    user: AuthenticatedUser,
    input: CreatePublishedContentDto,
  ): Promise<{ idea: ContentIdeaDto; version: ContentVersionDto }> {
    const timeZone = await getEffectiveContentTimeZone(
      this.settingsService,
      user,
      input.timeZone,
    );
    const actualDate = parseContentDate(input.actualDate);
    if (!actualDate) {
      throw new BadRequestException('Date must use YYYY-MM-DD.');
    }
    const actualTime = parseContentTime(input.actualTime);
    const reviewDueDate = addContentDays(actualDate, 7);
    const title = input.title.trim();
    const titleNormalized = normalizeContentName(title);
    const brief = input.brief?.trim() || null;
    const format = input.format?.trim() || null;
    const postUrl = input.postUrl.trim();
    const activeSince = addContentDays(new Date(), -1);

    try {
      return await this.prisma.$transaction(
        async (transaction) => {
          const previous = await transaction.contentChannelVersion.findMany({
            where: {
              userId: user.id,
              creationKey: input.idempotencyKey,
            },
            include: CONTENT_VERSION_INCLUDE,
          });
          const activePrevious = previous.filter(
            (version) => version.createdAt >= activeSince,
          );
          if (activePrevious.length < previous.length) {
            await transaction.contentChannelVersion.updateMany({
              where: {
                userId: user.id,
                creationKey: input.idempotencyKey,
                createdAt: { lt: activeSince },
              },
              data: { creationKey: null },
            });
          }
          if (activePrevious.length > 0) {
            const existing = activePrevious[0]!;
            if (!matchesPublishedRequest(existing, input)) {
              throw new ConflictException(
                'This idempotency key was already used for a different request.',
              );
            }
            return {
              idea: mapContentIdea(existing.idea),
              version: mapContentVersion(existing),
            };
          }

          const channel = await transaction.contentChannel.findFirst({
            where: {
              id: input.channelId,
              userId: user.id,
              archivedAt: null,
            },
            select: { id: true },
          });
          if (!channel) {
            throw new NotFoundException('Channel not found or unavailable.');
          }
          if (input.pillarId) {
            const pillar = await transaction.contentPillar.findFirst({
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

          const checklist = await transaction.contentChecklistItem.findMany({
            where: { userId: user.id, archivedAt: null },
            orderBy: [{ position: 'asc' }, { id: 'asc' }],
          });
          const checklistSnapshot = checklist.map((item) => ({
            itemId: item.id,
            label: item.label,
            position: item.position,
            checked: false,
          }));

          const idea = await transaction.contentIdea.create({
            data: {
              userId: user.id,
              title,
              titleNormalized,
              brief,
              evidenceNote: null,
              evidenceLinks: [],
              pillarId: input.pillarId ?? null,
            },
            include: { pillar: { select: { id: true, name: true } } },
          });
          const version = await transaction.contentChannelVersion.create({
            data: {
              userId: user.id,
              ideaId: idea.id,
              channelId: input.channelId,
              status: 'published',
              format,
              creationKey: input.idempotencyKey,
              actualDate,
              actualTime,
              timeZone,
              postUrl,
              reviewDueDate,
              reviewDueDateOverridden: false,
              checklist: checklistSnapshot,
            },
            include: CONTENT_VERSION_INCLUDE,
          });
          return {
            idea: mapContentIdea(idea),
            version: mapContentVersion(version),
          };
        },
        { isolationLevel: 'Serializable' },
      );
    } catch (error) {
      if (
        error instanceof ConflictException ||
        error instanceof NotFoundException ||
        error instanceof BadRequestException
      ) {
        throw error;
      }
      if (isUniqueConstraintError(error)) {
        const previous = await this.prisma.contentChannelVersion.findMany({
          where: { userId: user.id, creationKey: input.idempotencyKey },
          include: CONTENT_VERSION_INCLUDE,
        });
        const activePrevious = previous.filter(
          (version) => version.createdAt >= activeSince,
        );
        if (activePrevious.length > 0) {
          const existing = activePrevious[0]!;
          if (!matchesPublishedRequest(existing, input)) {
            throw new ConflictException(
              'This idempotency key was already used for a different request.',
            );
          }
          return {
            idea: mapContentIdea(existing.idea),
            version: mapContentVersion(existing),
          };
        }
        throw new ConflictException(CONTENT_IDEA_DUPLICATE_ERROR);
      }
      throw error;
    }
  }
}
