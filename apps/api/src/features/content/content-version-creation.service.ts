import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import type { AuthenticatedUser } from '../../auth/auth.types.js';
import { PrismaService } from '../../database/prisma.service.js';
import type { CreateContentVersionsDto } from './dto/create-content-versions.dto.js';
import {
  CONTENT_VERSION_INCLUDE,
  mapContentVersion,
} from './content.mapper.js';
import { addContentDays } from './content.utils.js';
import { isUniqueConstraintError } from './content.helpers.js';

function matchesVersionRequest(
  versions: Array<{ ideaId: string; channelId: string }>,
  ideaId: string,
  channelIds: string[],
): boolean {
  if (versions.length !== channelIds.length) return false;
  if (!versions.every((version) => version.ideaId === ideaId)) return false;
  const existingChannels = new Set(
    versions.map((version) => version.channelId),
  );
  return channelIds.every((channelId) => existingChannels.has(channelId));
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
  constructor(private readonly prisma: PrismaService) {}

  async createVersions(
    user: AuthenticatedUser,
    ideaId: string,
    input: CreateContentVersionsDto,
  ): Promise<{ versions: ReturnType<typeof mapContentVersion>[] }> {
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
            if (
              !matchesVersionRequest(activePrevious, ideaId, input.channelIds)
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
                status: 'selected',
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
            !matchesVersionRequest(activePrevious, ideaId, input.channelIds)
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
}
