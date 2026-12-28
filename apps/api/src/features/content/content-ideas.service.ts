import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { Prisma } from '@prisma/client';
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
  decodeContentIdeaCursor,
  encodeContentIdeaCursor,
  normalizeContentName,
} from './content.utils.js';
import { isUniqueConstraintError } from './content.helpers.js';

const CONTENT_IDEA_INCLUDE = {
  pillar: { select: { id: true, name: true } },
} as const;

type ContentIdeaQueryRow = Parameters<typeof mapContentIdea>[0] & {
  priority: 0 | 1;
  sortAt: Date;
  hasInvalidPublication: boolean;
};

function dateRangeSql(
  dateColumn: 'planned_date' | 'actual_date',
  from?: string,
  to?: string,
) {
  const column =
    dateColumn === 'planned_date'
      ? Prisma.sql`v.planned_date`
      : Prisma.sql`v.actual_date`;
  const bounds: ReturnType<typeof Prisma.sql>[] = [];
  if (from) bounds.push(Prisma.sql`${column} >= ${from}::date`);
  if (to) bounds.push(Prisma.sql`${column} <= ${to}::date`);
  return Prisma.sql`(${Prisma.join(bounds, ' AND ')})`;
}

@Injectable()
export class ContentIdeasService {
  constructor(private readonly prisma: PrismaService) {}

  async getIdeas(
    user: AuthenticatedUser,
    query: GetContentIdeasQueryDto,
  ): Promise<ContentIdeasResult> {
    const filters: ReturnType<typeof Prisma.sql>[] = [
      Prisma.sql`i.user_id = ${user.id}`,
    ];
    if (!query.includeArchived) {
      filters.push(Prisma.sql`i.archived_at IS NULL`);
    }
    if (query.q) {
      filters.push(
        Prisma.sql`POSITION(LOWER(${query.q}) IN LOWER(i.title)) > 0`,
      );
    }
    if (query.pillarId) {
      filters.push(Prisma.sql`i.pillar_id = ${query.pillarId}`);
    }

    const versionFilters: ReturnType<typeof Prisma.sql>[] = [
      Prisma.sql`v.user_id = i.user_id`,
      Prisma.sql`v.idea_id = i.id`,
    ];
    if (!query.includeArchived) {
      versionFilters.push(Prisma.sql`v.archived_at IS NULL`);
    }
    if (query.channelId) {
      versionFilters.push(Prisma.sql`v.channel_id = ${query.channelId}`);
    }
    if (query.status) {
      versionFilters.push(Prisma.sql`v.status = ${query.status}`);
    }
    if (query.from || query.to) {
      versionFilters.push(Prisma.sql`
        (
          (v.status IN ('selected', 'draft', 'review', 'scheduled')
            AND ${dateRangeSql('planned_date', query.from, query.to)}
          )
          OR
          (v.status IN ('published', 'analyzed')
            AND ${dateRangeSql('actual_date', query.from, query.to)}
          )
        )
      `);
    }

    const hasVersionFilter = Boolean(
      query.channelId || query.status || query.from || query.to,
    );
    if (hasVersionFilter) {
      filters.push(Prisma.sql`
        EXISTS (
          SELECT 1
          FROM public.content_channel_versions AS v
          WHERE ${Prisma.join(versionFilters, ' AND ')}
        )
      `);
    }

    let cursorFilter: ReturnType<typeof Prisma.sql> | null = null;
    if (query.cursor) {
      const cursor = decodeContentIdeaCursor(query.cursor);
      if (!cursor) throw new BadRequestException('Invalid content cursor.');
      cursorFilter = Prisma.sql`
        ranked.priority > ${cursor.priority}
        OR (
          ranked.priority = ${cursor.priority}
          AND (
            ranked.sort_at < ${cursor.sortAt}::timestamptz
            OR ranked.sort_at IS NULL
            OR (
              ranked.sort_at = ${cursor.sortAt}::timestamptz
              AND ranked.id < ${cursor.id}
            )
          )
        )
      `;
    }

    const records = await this.prisma.$queryRaw<
      ContentIdeaQueryRow[]
    >(Prisma.sql`
      WITH idea_metrics AS (
        SELECT
          i.id,
          i.updated_at,
          COUNT(v.id) FILTER (WHERE v.archived_at IS NULL) AS active_version_count,
          COALESCE(
            BOOL_OR(v.status NOT IN ('published', 'analyzed'))
              FILTER (WHERE v.archived_at IS NULL),
            FALSE
          ) AS has_unfinished_version,
          COALESCE(
            BOOL_OR(v.actual_date IS NULL OR v.time_zone IS NULL)
              FILTER (
                WHERE v.archived_at IS NULL
                  AND v.status IN ('published', 'analyzed')
              ),
            FALSE
          ) AS has_invalid_publication,
          MAX(
            (
              v.actual_date + COALESCE(v.actual_time, TIME '00:00:00')
            ) AT TIME ZONE v.time_zone
          ) FILTER (
            WHERE v.archived_at IS NULL
              AND v.status IN ('published', 'analyzed')
          ) AS latest_actual_at
        FROM public.content_ideas AS i
        LEFT JOIN public.content_channel_versions AS v
          ON v.user_id = i.user_id
          AND v.idea_id = i.id
        WHERE ${Prisma.join(filters, ' AND ')}
        GROUP BY i.id, i.updated_at
      ),
      ranked_ideas AS (
        SELECT
          id,
          CASE
            WHEN active_version_count = 0 OR has_unfinished_version THEN 0
            ELSE 1
          END AS priority,
          CASE
            WHEN active_version_count = 0 OR has_unfinished_version
              THEN updated_at
            ELSE latest_actual_at
          END AS sort_at,
          has_invalid_publication
        FROM idea_metrics
      ),
      idea_page AS (
        SELECT
          ranked.id,
          ranked.priority,
          ranked.sort_at,
          ranked.has_invalid_publication
        FROM ranked_ideas AS ranked
        ${cursorFilter ? Prisma.sql`WHERE ${cursorFilter}` : Prisma.empty}
        ORDER BY ranked.priority ASC, ranked.sort_at DESC NULLS LAST, ranked.id DESC
        LIMIT ${query.pageSize + 1}
      )
      SELECT
        i.id,
        i.user_id AS "userId",
        i.title,
        i.title_normalized AS "titleNormalized",
        i.brief,
        i.evidence_note AS "evidenceNote",
        i.evidence_links AS "evidenceLinks",
        i.pillar_id AS "pillarId",
        i.archived_at AS "archivedAt",
        i.created_at AS "createdAt",
        i.updated_at AS "updatedAt",
        CASE
          WHEN p.id IS NULL THEN NULL
          ELSE jsonb_build_object('id', p.id, 'name', p.name)
        END AS pillar,
        idea_page.priority,
        idea_page.sort_at AS "sortAt",
        idea_page.has_invalid_publication AS "hasInvalidPublication"
      FROM idea_page
      JOIN public.content_ideas AS i
        ON i.id = idea_page.id
        AND i.user_id = ${user.id}
      LEFT JOIN public.content_pillars AS p
        ON p.id = i.pillar_id
        AND p.user_id = i.user_id
      ORDER BY
        idea_page.priority ASC,
        idea_page.sort_at DESC NULLS LAST,
        idea_page.id DESC
    `);
    if (records.some(({ hasInvalidPublication, priority, sortAt }) => {
      return hasInvalidPublication || (priority === 1 && !sortAt);
    })) {
      throw new Error(
        'Published content versions must have an actual date and saved time zone.',
      );
    }
    const hasMore = records.length > query.pageSize;
    const page = hasMore ? records.slice(0, query.pageSize) : records;
    const lastRecord = page.at(-1);

    return {
      ideas: page.map(mapContentIdea),
      nextCursor:
        hasMore && lastRecord
          ? encodeContentIdeaCursor({
              id: lastRecord.id,
              priority: lastRecord.priority,
              sortAt: lastRecord.sortAt,
            })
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
