import type { Prisma } from '@prisma/client';
import type {
  ContentCalendarVersionDto,
  ContentChannelDto,
  ContentChecklistItemDto,
  ContentIdeaDto,
  ContentPillarDto,
  ContentVersionDto,
  ContentWeeklyGoalDto,
} from '../../common/api-contracts.js';
import {
  parseContentEvidenceLinks,
  parseContentVersionChecklist,
  parseContentVersionMetrics,
} from './content.utils.js';

type ContentIdeaWithRelations = Prisma.ContentIdeaGetPayload<{
  include: {
    pillar: { select: { id: true; name: true } };
  };
}>;

export const CONTENT_VERSION_INCLUDE = {
  channel: { select: { id: true, name: true } },
  idea: {
    include: {
      pillar: { select: { id: true, name: true } },
    },
  },
} satisfies Prisma.ContentChannelVersionInclude;

type ContentVersionWithRelations = Prisma.ContentChannelVersionGetPayload<{
  include: typeof CONTENT_VERSION_INCLUDE;
}>;

export function toDateKey(value: Date): string {
  return value.toISOString().slice(0, 10);
}

export function toTimeKey(value: Date | null): string | null {
  return value ? value.toISOString().slice(11, 16) : null;
}

export function mapContentChecklistItem(
  item: { id: string; label: string; position: number },
): ContentChecklistItemDto {
  return {
    id: item.id,
    label: item.label,
    position: item.position,
  };
}

export function mapContentWeeklyGoal(goal: {
  effectiveWeekStart: Date;
  weeklyTarget: number;
}): ContentWeeklyGoalDto {
  return {
    effectiveWeekStart: toDateKey(goal.effectiveWeekStart),
    weeklyTarget: goal.weeklyTarget,
  };
}

export function mapContentChannel(channel: {
  id: string;
  name: string;
  profileUrl: string | null;
  archivedAt: Date | null;
}): ContentChannelDto {
  return {
    id: channel.id,
    name: channel.name,
    profileUrl: channel.profileUrl,
    ...(channel.archivedAt
      ? { archivedAt: channel.archivedAt.toISOString() }
      : {}),
  };
}

export function mapContentPillar(pillar: {
  id: string;
  name: string;
  description: string | null;
  archivedAt: Date | null;
}): ContentPillarDto {
  return {
    id: pillar.id,
    name: pillar.name,
    description: pillar.description,
    ...(pillar.archivedAt
      ? { archivedAt: pillar.archivedAt.toISOString() }
      : {}),
  };
}

export function mapContentIdea(idea: ContentIdeaWithRelations): ContentIdeaDto {
  return {
    id: idea.id,
    title: idea.title,
    brief: idea.brief,
    evidenceNote: idea.evidenceNote,
    pillar: idea.pillar,
    evidenceLinks: parseContentEvidenceLinks(idea.evidenceLinks).map((link) => ({
      id: link.id,
      url: link.url,
      label: link.label,
    })),
    ...(idea.archivedAt
      ? { archivedAt: idea.archivedAt.toISOString() }
      : {}),
    createdAt: idea.createdAt.toISOString(),
    updatedAt: idea.updatedAt.toISOString(),
  };
}

export function mapContentVersion(
  version: ContentVersionWithRelations,
): ContentVersionDto {
  return {
    id: version.id,
    ideaId: version.ideaId,
    channelId: version.channelId,
    status: version.status as ContentVersionDto['status'],
    format: version.format,
    draftText: version.draftText,
    revision: version.revision,
    plannedDate: version.plannedDate ? toDateKey(version.plannedDate) : null,
    plannedTime: toTimeKey(version.plannedTime),
    actualDate: version.actualDate ? toDateKey(version.actualDate) : null,
    actualTime: toTimeKey(version.actualTime),
    timeZone: version.timeZone,
    postUrl: version.postUrl,
    reviewDueDate: version.reviewDueDate
      ? toDateKey(version.reviewDueDate)
      : null,
    reviewDueDateOverridden: version.reviewDueDateOverridden,
    learningNote: version.learningNote,
    reviewedAt: version.reviewedAt?.toISOString() ?? null,
    archivedAt: version.archivedAt?.toISOString() ?? null,
    createdAt: version.createdAt.toISOString(),
    updatedAt: version.updatedAt.toISOString(),
    channel: version.channel,
    idea: mapContentIdea(version.idea),
    checklist: parseContentVersionChecklist(version.checklist).map((item) => ({
      itemId: item.itemId,
      label: item.label,
      position: item.position,
      checked: item.checked,
    })),
    metrics: parseContentVersionMetrics(version.metrics).map((metric) => ({
      id: metric.id,
      name: metric.name,
      value: metric.value,
    })),
  };
}

export function mapContentCalendarVersion(
  version: ContentVersionWithRelations,
): ContentCalendarVersionDto {
  const mapped = mapContentVersion(version);
  const calendarDate =
    version.status === 'published' || version.status === 'reviewed'
      ? mapped.actualDate
      : mapped.plannedDate;
  if (!calendarDate) {
    throw new Error('A calendar version must have a publication date.');
  }
  return { ...mapped, calendarDate };
}
