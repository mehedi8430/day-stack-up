import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { AuthenticatedUser } from '../../auth/auth.types.js';
import {
  type ContentChecklistItemDto,
  type ContentChannelsResult,
  type ContentPillarsResult,
  type ContentSetupResult,
} from '../../common/api-contracts.js';
import { isValidTimeZone } from '../../common/timezone.js';
import { PrismaService } from '../../database/prisma.service.js';
import { SettingsService } from '../settings/settings.service.js';
import type { GetContentResourcesQueryDto } from './dto/get-content-resources-query.dto.js';
import type {
  SaveContentChannelDto,
  SaveContentChecklistDto,
  SaveContentPillarDto,
} from './dto/save-content-resource.dto.js';
import type { SetupContentDto } from './dto/setup-content.dto.js';
import {
  mapContentChecklistItem,
  mapContentChannel,
  mapContentPillar,
  mapContentWeeklyGoal,
} from './content.mapper.js';
import {
  getDateKeyInTimeZone,
  getSaturdayWeekStart,
  normalizeContentName,
} from './content.utils.js';
import { isUniqueConstraintError } from './content.helpers.js';

export const CONTENT_CHECKLIST_SEEDS = [
  'Accuracy',
  'One clear message',
  'Evidence',
  'Takeaway',
] as const;

const CONTENT_RESOURCE_ORDER = { id: 'asc' } as const;

@Injectable()
export class ContentSettingsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly settingsService: SettingsService,
  ) { }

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
}
