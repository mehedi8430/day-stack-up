import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type { Prisma } from '@prisma/client';
import type { AuthenticatedUser } from '../../auth/auth.types.js';
import {
  CONTENT_IDEA_DUPLICATE_ERROR,
  CONTENT_PILLAR_NOT_FOUND_ERROR,
  type ContentIdeasResult,
} from '../../common/api-contracts.js';
import { PrismaService } from '../../database/prisma.service.js';
import type { CreateContentIdeaDto } from './dto/create-content-idea.dto.js';
import type { GetContentIdeasQueryDto } from './dto/get-content-ideas-query.dto.js';
import { mapContentIdea } from './content.mapper.js';
import {
  decodeContentCursor,
  encodeContentCursor,
  normalizeContentName,
} from './content.utils.js';
import { isUniqueConstraintError, toUtcDate } from './content.helpers.js';

const CONTENT_IDEA_INCLUDE = {
  pillar: { select: { id: true, name: true } },
} as const;

@Injectable()
export class ContentIdeasService {
  constructor(private readonly prisma: PrismaService) {}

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
      nextCursor: hasMore && lastRecord ? encodeContentCursor(lastRecord) : null,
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
          evidenceLinks: input.evidenceLinks.map(({ url, label }) => ({
            id: randomUUID(),
            url,
            label: label?.trim() || null,
          })),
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
      const updated = await this.prisma.contentIdea.updateMany({
        where: { id, userId: user.id, archivedAt: null },
        data: {
          title: input.title.trim(),
          titleNormalized: normalizeContentName(input.title),
          brief: input.brief?.trim() || null,
          evidenceNote: input.evidenceNote?.trim() || null,
          pillarId: input.pillarId ?? null,
          evidenceLinks: input.evidenceLinks.map(({ url, label }) => ({
            id: randomUUID(),
            url,
            label: label?.trim() || null,
          })),
        },
      });
      if (updated.count === 0) throw new NotFoundException('Idea not found');
      const idea = await this.prisma.contentIdea.findFirst({
        where: { id, userId: user.id, archivedAt: null },
        include: CONTENT_IDEA_INCLUDE,
      });
      if (!idea) throw new NotFoundException('Idea not found');
      return { idea: mapContentIdea(idea) };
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
}
