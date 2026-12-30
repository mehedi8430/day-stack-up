import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import type { AuthenticatedUser } from '../../auth/auth.types.js';
import type { PrismaService } from '../../database/prisma.service.js';
import type { SettingsService } from '../settings/settings.service.js';
import { createContentIdeaSchema } from './dto/create-content-idea.dto.js';
import { createPublishedContentSchema } from './dto/create-published-content.dto.js';
import { createContentVersionsSchema } from './dto/create-content-versions.dto.js';
import { ContentGoalsService } from './content-goals.service.js';
import { ContentIdeasService } from './content-ideas.service.js';
import { ContentService } from './content.service.js';
import { ContentSettingsService } from './content-settings.service.js';
import { ContentVersionCreationService } from './content-version-creation.service.js';
import { ContentVersionsService } from './content-versions.service.js';
import {
  decodeContentIdeaCursor,
  encodeContentIdeaCursor,
} from './content.utils.js';

const user: AuthenticatedUser = {
  id: '550e8400-e29b-41d4-a716-446655440000',
  email: 'user@example.com',
};

const goal = {
  id: '550e8400-e29b-41d4-a716-446655440001',
  userId: user.id,
  effectiveWeekStart: new Date('2026-12-19T00:00:00.000Z'),
  weeklyTarget: 5,
  createdAt: new Date('2026-12-20T12:00:00.000Z'),
};

const checklist = [
  {
    id: '550e8400-e29b-41d4-a716-446655440002',
    userId: user.id,
    label: 'Accuracy',
    labelNormalized: 'accuracy',
    position: 0,
    archivedAt: null,
  },
];

function ideaRow(overrides: Record<string, unknown> = {}) {
  return {
    id: '550e8400-e29b-41d4-a716-446655440003',
    userId: user.id,
    title: 'A project lesson',
    titleNormalized: 'a project lesson',
    brief: 'A useful detail',
    evidenceNote: null,
    pillarId: null,
    archivedAt: null,
    createdAt: new Date('2026-12-20T12:00:00.000Z'),
    updatedAt: new Date('2026-12-20T12:00:00.000Z'),
    evidenceLinks: [],
    pillar: null,
    ...overrides,
  };
}

function versionRow(overrides: Record<string, unknown> = {}) {
  const channelId =
    (overrides.channelId as string | undefined) ??
    '550e8400-e29b-41d4-a716-446655440012';
  const ideaId = (overrides.ideaId as string | undefined) ?? 'idea-id';
  return {
    id: '550e8400-e29b-41d4-a716-446655440013',
    userId: user.id,
    ideaId,
    channelId,
    status: 'selected',
    format: null,
    draftText: null,
    revision: 1,
    creationKey: null,
    plannedDate: null,
    plannedTime: null,
    actualDate: null,
    actualTime: null,
    timeZone: null,
    postUrl: null,
    reviewDueDate: null,
    reviewDueDateOverridden: false,
    learningNote: null,
    checklist: [],
    metrics: [],
    reviewedAt: null,
    archivedAt: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    channel: { id: channelId, name: 'Newsletter' },
    idea: ideaRow({ id: ideaId }),
    ...overrides,
  };
}

function createService() {
  const transactionMocks = {
    contentIdea: {
      updateMany: vi.fn().mockResolvedValue({ count: 1 }),
      findFirst: vi.fn().mockResolvedValue(ideaRow()),
      create: vi.fn().mockResolvedValue(ideaRow()),
    },
    contentChannel: {
      findMany: vi.fn().mockResolvedValue([]),
      findFirst: vi.fn().mockResolvedValue({ id: '550e8400-e29b-41d4-a716-446655440012' }),
    },
    contentPillar: {
      findFirst: vi.fn().mockResolvedValue({ id: '550e8400-e29b-41d4-a716-446655440020' }),
    },
    contentWeeklyGoal: {
      createMany: vi.fn().mockResolvedValue({ count: 0 }),
      findUnique: vi.fn().mockResolvedValue(goal),
    },
    contentChecklistItem: {
      createMany: vi.fn().mockResolvedValue({ count: 0 }),
      findMany: vi.fn().mockResolvedValue(checklist),
    },
    contentChannelVersion: {
      findMany: vi.fn().mockResolvedValue([]),
      create: vi.fn(),
      updateMany: vi.fn().mockResolvedValue({ count: 0 }),
    },
  };
  const mocks = {
    contentChannel: {
      findMany: vi.fn(),
    },
    contentPillar: {
      findMany: vi.fn(),
      findFirst: vi.fn(),
    },
    contentChecklistItem: {
      findFirst: vi.fn(),
      findMany: vi.fn(),
    },
    contentIdea: {
      findMany: vi.fn(),
      findFirst: vi.fn(),
      create: vi.fn(),
      updateMany: vi.fn().mockResolvedValue({ count: 1 }),
    },
    contentChannelVersion: {
      findFirst: vi.fn(),
      findMany: vi.fn(),
      updateMany: vi.fn(),
    },
    $queryRaw: vi.fn().mockResolvedValue([]),
    $transaction: vi.fn(
      (callback: (transaction: typeof transactionMocks) => unknown) =>
        callback(transactionMocks),
    ),
  };
  const getProfile = vi
    .fn<() => Promise<{ name: string; timezone: string | null }>>()
    .mockResolvedValue({ name: '', timezone: null });
  const settingsService = {
    getProfile,
  } as unknown as SettingsService;
  const prisma = mocks as unknown as PrismaService;

  return {
    service: new ContentService(
      new ContentSettingsService(prisma, settingsService),
      new ContentIdeasService(prisma),
      new ContentVersionCreationService(prisma, settingsService),
      new ContentVersionsService(prisma, settingsService),
      new ContentGoalsService(prisma, settingsService),
    ),
    mocks,
    transactionMocks,
    getProfile,
  };
}

describe('ContentService', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('initializes the goal and starter checklist without resetting existing settings', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-19T00:30:00.000Z'));
    const { service, transactionMocks, getProfile } = createService();
    getProfile.mockResolvedValue({
      name: '',
      timezone: 'America/Los_Angeles',
    });

    const result = await service.setup(user, { timeZone: 'UTC' });

    expect(transactionMocks.contentWeeklyGoal.createMany).toHaveBeenCalledWith({
      data: [
        {
          userId: user.id,
          effectiveWeekStart: new Date('2026-12-12T00:00:00.000Z'),
          weeklyTarget: 2,
        },
      ],
      skipDuplicates: true,
    });
    expect(transactionMocks.contentChecklistItem.createMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.arrayContaining([
          expect.objectContaining({
            userId: user.id,
            label: 'One clear message',
          }),
        ]),
        skipDuplicates: true,
      }),
    );
    expect(transactionMocks.contentWeeklyGoal.findUnique).toHaveBeenCalledWith({
      where: {
        userId_effectiveWeekStart: {
          userId: user.id,
          effectiveWeekStart: new Date('2026-12-12T00:00:00.000Z'),
        },
      },
    });
    expect(result.goal.weeklyTarget).toBe(5);
    expect(result.checklist).toEqual([
      { id: checklist[0].id, label: 'Accuracy', position: 0 },
    ]);
  });

  it('requires a valid time zone when the profile has none', async () => {
    const { service, mocks } = createService();

    await expect(
      service.setup(user, { timeZone: 'invalid zone' }),
    ).rejects.toThrow(BadRequestException);
    expect(mocks.$transaction).not.toHaveBeenCalled();
  });

  it('filters ideas by the authenticated account and returns a next cursor', async () => {
    const { service, mocks } = createService();
    const firstIdea = ideaRow();
    const secondIdea = ideaRow({
      id: '550e8400-e29b-41d4-a716-446655440004',
      title: 'Another project lesson',
    });
    mocks.$queryRaw.mockResolvedValue([
      { ...firstIdea, priority: 0, sortAt: firstIdea.updatedAt },
      { ...secondIdea, priority: 0, sortAt: secondIdea.updatedAt },
    ]);

    const result = await service.getIdeas(user, {
      pageSize: 1,
      q: 'project',
    });

    expect(mocks.$queryRaw).toHaveBeenCalledOnce();
    expect(result.ideas.map(({ id }) => id)).toEqual([firstIdea.id]);
    expect(mocks.$queryRaw).toHaveBeenCalledWith(
      expect.objectContaining({
        sql: expect.stringContaining(
          'AT TIME ZONE v.time_zone',
        ),
      }),
    );
    expect(mocks.$queryRaw).toHaveBeenCalledWith(
      expect.objectContaining({
        sql: expect.stringContaining(
          "COALESCE(v.actual_time, TIME '00:00:00')",
        ),
      }),
    );
    expect(mocks.$queryRaw).toHaveBeenCalledWith(
      expect.objectContaining({
        sql: expect.stringContaining(
          'v.actual_date IS NULL OR v.time_zone IS NULL',
        ),
      }),
    );
    expect(decodeContentIdeaCursor(result.nextCursor!)).toEqual({
      id: firstIdea.id,
      priority: 0,
      sortAt: firstIdea.updatedAt,
    });
  });

  it('continues idea pages from the full priority and timestamp cursor', async () => {
    const { service, mocks } = createService();
    const cursor = {
      id: '550e8400-e29b-41d4-a716-446655440004',
      priority: 1 as const,
      sortAt: new Date('2026-12-20T12:30:00.000Z'),
    };

    await service.getIdeas(user, {
      pageSize: 25,
      cursor: encodeContentIdeaCursor(cursor),
    });

    expect(mocks.$queryRaw).toHaveBeenCalledWith(
      expect.objectContaining({
        sql: expect.stringContaining('ranked.sort_at <'),
        values: expect.arrayContaining([
          cursor.priority,
          cursor.sortAt,
          cursor.id,
        ]),
      }),
    );
  });

  it('fails explicitly when a published version has no saved time zone', async () => {
    const { service, mocks } = createService();
    mocks.$queryRaw.mockResolvedValue([
      {
        ...ideaRow(),
        priority: 0,
        sortAt: ideaRow().updatedAt,
        hasInvalidPublication: true,
      },
    ]);

    await expect(service.getIdeas(user, { pageSize: 25 })).rejects.toThrow(
      'Published content versions must have an actual date and saved time zone.',
    );
  });

  it('filters ideas through account owned versions and pillars', async () => {
    const { service, mocks } = createService();
    mocks.contentIdea.findMany.mockResolvedValue([]);

    await service.getIdeas(user, {
      pageSize: 25,
      channelId: '550e8400-e29b-41d4-a716-446655440005',
      pillarId: '550e8400-e29b-41d4-a716-446655440006',
      status: 'scheduled',
      from: '2026-12-01',
      to: '2026-12-31',
    });

    expect(mocks.$queryRaw).toHaveBeenCalledWith(
      expect.objectContaining({
        sql: expect.stringContaining(
          "v.status IN ('selected', 'draft', 'review', 'scheduled')",
        ),
        values: expect.arrayContaining([
          user.id,
          '550e8400-e29b-41d4-a716-446655440006',
          '550e8400-e29b-41d4-a716-446655440005',
          'scheduled',
          '2026-12-01',
          '2026-12-31',
        ]),
      }),
    );
  });

  it('uses planned dates before publication and actual dates after publication', async () => {
    const { service, mocks } = createService();
    mocks.contentChannelVersion.findMany.mockResolvedValue([]);

    await service.getVersions(user, {
      pageSize: 25,
      from: '2026-12-01',
      to: '2026-12-31',
    });

    expect(mocks.contentChannelVersion.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          OR: [
            {
              status: {
                in: ['selected', 'draft', 'review', 'scheduled'],
              },
              plannedDate: {
                gte: new Date('2026-12-01T00:00:00.000Z'),
                lte: new Date('2026-12-31T00:00:00.000Z'),
              },
            },
            {
              status: { in: ['published', 'analyzed'] },
              actualDate: {
                gte: new Date('2026-12-01T00:00:00.000Z'),
                lte: new Date('2026-12-31T00:00:00.000Z'),
              },
            },
          ],
        }),
      }),
    );
  });

  it('paginates channel options within the authenticated account', async () => {
    const { service, mocks } = createService();
    mocks.contentChannel.findMany.mockResolvedValue([
      {
        id: '550e8400-e29b-41d4-a716-446655440007',
        name: 'Newsletter',
        profileUrl: null,
      },
      {
        id: '550e8400-e29b-41d4-a716-446655440008',
        name: 'Blog',
        profileUrl: 'https://example.com',
      },
    ]);

    const result = await service.getChannels(user, {
      pageSize: 1,
      cursor: '550e8400-e29b-41d4-a716-446655440006',
    });

    expect(mocks.contentChannel.findMany).toHaveBeenCalledWith({
      where: {
        userId: user.id,
        archivedAt: null,
        id: { gt: '550e8400-e29b-41d4-a716-446655440006' },
      },
      orderBy: { id: 'asc' },
      take: 2,
    });
    expect(result.channels).toEqual([
      {
        id: '550e8400-e29b-41d4-a716-446655440007',
        name: 'Newsletter',
        profileUrl: null,
      },
    ]);
    expect(result.nextCursor).toBe('550e8400-e29b-41d4-a716-446655440007');
  });

  it('paginates checklist items by their saved position and account owned cursor', async () => {
    const { service, mocks } = createService();
    const cursor = '550e8400-e29b-41d4-a716-446655440009';
    const next = '550e8400-e29b-41d4-a716-446655440010';
    mocks.contentChecklistItem.findFirst.mockResolvedValue({
      id: cursor,
      position: 2,
    });
    mocks.contentChecklistItem.findMany.mockResolvedValue([
      {
        ...checklist[0],
        id: next,
        label: 'Evidence',
        labelNormalized: 'evidence',
        position: 3,
      },
    ]);

    await service.getChecklist(user, { pageSize: 1, cursor });

    expect(mocks.contentChecklistItem.findFirst).toHaveBeenCalledWith({
      where: { id: cursor, userId: user.id },
      select: { id: true, position: true },
    });
    expect(mocks.contentChecklistItem.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          userId: user.id,
          archivedAt: null,
          OR: [
            { position: { gt: 2 } },
            { position: 2, id: { gt: cursor } },
          ],
        }),
        orderBy: [{ position: 'asc' }, { id: 'asc' }],
        take: 2,
      }),
    );
  });

  it('rejects malformed cursors before querying ideas', async () => {
    const { service, mocks } = createService();

    await expect(
      service.getIdeas(user, { pageSize: 25, cursor: 'invalid' }),
    ).rejects.toThrow(BadRequestException);
    expect(mocks.$queryRaw).not.toHaveBeenCalled();
  });

  it('creates an idea with normalized title and account owned pillar', async () => {
    const { service, mocks } = createService();
    mocks.contentPillar.findFirst.mockResolvedValue({ id: 'pillar-id' });
    mocks.contentIdea.create.mockResolvedValue(
      ideaRow({
        title: 'An idea',
        titleNormalized: 'an idea',
        pillarId: 'pillar-id',
        pillar: { id: 'pillar-id', name: 'Projects' },
        evidenceLinks: [
          {
            id: 'link-id',
            url: 'https://example.com/source',
            label: 'Source',
          },
        ],
      }),
    );

    const result = await service.createIdea(user, {
      title: '  An idea ',
      pillarId: 'pillar-id',
      evidenceLinks: [
        { url: 'https://example.com/source', label: ' Source ' },
      ],
    });

    expect(mocks.contentPillar.findFirst).toHaveBeenCalledWith({
      where: { id: 'pillar-id', userId: user.id, archivedAt: null },
      select: { id: true },
    });
    expect(mocks.contentIdea.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          userId: user.id,
          title: 'An idea',
          titleNormalized: 'an idea',
          pillarId: 'pillar-id',
          evidenceLinks: [
            {
              id: expect.any(String),
              url: 'https://example.com/source',
              label: 'Source',
            },
          ],
        }),
      }),
    );
    expect(result.idea.pillar).toEqual({ id: 'pillar-id', name: 'Projects' });
  });

  it('does not accept a pillar owned by another account', async () => {
    const { service, mocks } = createService();
    mocks.contentPillar.findFirst.mockResolvedValue(null);

    await expect(
      service.createIdea(user, {
        title: 'An idea',
        pillarId: 'another-users-pillar',
        evidenceLinks: [],
      }),
    ).rejects.toThrow(new NotFoundException('Pillar not found'));
    expect(mocks.contentIdea.create).not.toHaveBeenCalled();
  });

  it('reports a duplicate title as a conflict', async () => {
    const { service, mocks } = createService();
    mocks.contentIdea.create.mockRejectedValue({ code: 'P2002' });

    await expect(
      service.createIdea(user, {
        title: 'An idea',
        evidenceLinks: [],
      }),
    ).rejects.toThrow(ConflictException);
  });

  it('updates an idea and replaces its evidence links in one update', async () => {
    const { service, mocks } = createService();
    mocks.contentIdea.findFirst.mockResolvedValue(
      ideaRow({
        title: 'Updated idea',
        evidenceLinks: [
          {
            id: 'link-id',
            url: 'https://example.com/source',
            label: 'Source',
          },
        ],
      }),
    );

    const result = await service.updateIdea(user, 'idea-id', {
      title: '  Updated idea ',
      evidenceLinks: [{ url: 'https://example.com/source', label: ' Source ' }],
    });

    expect(mocks.$transaction).not.toHaveBeenCalled();
    expect(mocks.contentIdea.updateMany).toHaveBeenCalledWith({
      where: { id: 'idea-id', userId: user.id, archivedAt: null },
      data: expect.objectContaining({
        title: 'Updated idea',
        titleNormalized: 'updated idea',
        evidenceLinks: [
          {
            id: expect.any(String),
            url: 'https://example.com/source',
            label: 'Source',
          },
        ],
      }),
    });
    expect(mocks.contentIdea.findFirst).toHaveBeenCalledWith({
      where: { id: 'idea-id', userId: user.id, archivedAt: null },
      include: { pillar: { select: { id: true, name: true } } },
    });
    expect(result.idea.evidenceLinks).toEqual([
      { id: 'link-id', url: 'https://example.com/source', label: 'Source' },
    ]);
  });

  it('does not update evidence links when the idea is not owned', async () => {
    const { service, mocks } = createService();
    mocks.contentIdea.updateMany.mockResolvedValue({ count: 0 });

    await expect(
      service.updateIdea(user, 'another-users-idea', {
        title: 'Updated idea',
        evidenceLinks: [],
      }),
    ).rejects.toThrow(NotFoundException);
    expect(mocks.contentIdea.findFirst).not.toHaveBeenCalled();
  });

  it('rejects a stale version revision before updating any fields', async () => {
    const { service, mocks } = createService();
    mocks.contentChannelVersion.findFirst.mockResolvedValue({
      id: 'version-id',
      revision: 4,
      status: 'draft',
      actualDate: null,
      reviewDueDate: null,
      reviewDueDateOverridden: false,
    });

    await expect(
      service.updateVersion(user, 'version-id', { expectedRevision: 3 }),
    ).rejects.toThrow(ConflictException);
    expect(mocks.contentChannelVersion.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          id: 'version-id',
          userId: user.id,
          archivedAt: null,
          idea: { is: { userId: user.id, archivedAt: null } },
          channel: { is: { userId: user.id } },
        }),
      }),
    );
    expect(mocks.contentChannelVersion.updateMany).not.toHaveBeenCalled();
  });

  it('requires a planned date before transitioning a version to Scheduled', async () => {
    const { service, mocks } = createService();
    mocks.contentChannelVersion.findFirst.mockResolvedValue({
      id: 'version-id',
      revision: 1,
      status: 'selected',
      plannedDate: null,
      plannedTime: null,
      actualDate: null,
      actualTime: null,
      timeZone: null,
      postUrl: null,
      reviewDueDate: null,
      reviewDueDateOverridden: false,
      learningNote: null,
    });

    await expect(
      service.transitionVersion(user, 'version-id', { status: 'scheduled' }),
    ).rejects.toThrow(BadRequestException);
    expect(mocks.contentChannelVersion.updateMany).not.toHaveBeenCalled();
  });

  it('moves a published version to analyzed when a learning note is added', async () => {
    const { service, mocks } = createService();
    const current = {
      id: 'version-id',
      revision: 1,
      status: 'published',
      plannedDate: null,
      plannedTime: null,
      actualDate: new Date('2026-12-01T00:00:00.000Z'),
      actualTime: null,
      timeZone: 'UTC',
      postUrl: 'https://example.com/post',
      reviewDueDate: new Date('2026-12-08T00:00:00.000Z'),
      reviewDueDateOverridden: false,
      learningNote: null,
    };
    mocks.contentChannelVersion.findFirst
      .mockResolvedValueOnce(current)
      .mockResolvedValueOnce(
        versionRow({
          status: 'analyzed',
          actualDate: current.actualDate,
          postUrl: current.postUrl,
          timeZone: current.timeZone,
          reviewDueDate: current.reviewDueDate,
          learningNote: 'What worked',
          reviewedAt: new Date('2026-12-08T00:00:00.000Z'),
        }),
      );
    mocks.contentChannelVersion.updateMany.mockResolvedValue({ count: 1 });

    const result = await service.transitionVersion(user, 'version-id', {
      status: 'analyzed',
      learningNote: 'What worked',
    });

    expect(mocks.contentChannelVersion.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          id: 'version-id',
          userId: user.id,
          status: 'published',
        }),
        data: expect.objectContaining({
          status: 'analyzed',
          learningNote: 'What worked',
          reviewedAt: expect.any(Date),
        }),
      }),
    );
    expect(result.version.status).toBe('analyzed');
  });

  it('marks a published version analyzed without a learning note', async () => {
    const { service, mocks } = createService();
    const current = {
      id: 'version-id',
      revision: 1,
      status: 'published',
      plannedDate: null,
      plannedTime: null,
      actualDate: new Date('2026-12-01T00:00:00.000Z'),
      actualTime: null,
      timeZone: 'UTC',
      postUrl: 'https://example.com/post',
      reviewDueDate: new Date('2026-12-08T00:00:00.000Z'),
      reviewDueDateOverridden: false,
      learningNote: null,
    };
    mocks.contentChannelVersion.findFirst
      .mockResolvedValueOnce(current)
      .mockResolvedValueOnce(
        versionRow({
          status: 'analyzed',
          actualDate: current.actualDate,
          postUrl: current.postUrl,
          timeZone: current.timeZone,
          reviewDueDate: current.reviewDueDate,
          reviewedAt: new Date('2026-12-08T00:00:00.000Z'),
        }),
      );
    mocks.contentChannelVersion.updateMany.mockResolvedValue({ count: 1 });

    const result = await service.transitionVersion(user, 'version-id', {
      status: 'analyzed',
    });

    expect(mocks.contentChannelVersion.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          status: 'analyzed',
          learningNote: null,
          reviewedAt: expect.any(Date),
        }),
      }),
    );
    expect(result.version.status).toBe('analyzed');
  });

  it('allows clearing an analyzed version learning note when saving results', async () => {
    const { service, mocks } = createService();
    mocks.contentChannelVersion.findFirst
      .mockResolvedValueOnce({
        id: 'version-id',
        revision: 1,
        status: 'analyzed',
      })
      .mockResolvedValueOnce(
        versionRow({ status: 'analyzed', learningNote: null }),
      );
    mocks.contentChannelVersion.updateMany.mockResolvedValue({ count: 1 });

    const result = await service.saveResults(user, 'version-id', {
      metrics: [],
      learningNote: null,
    });

    expect(mocks.contentChannelVersion.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ learningNote: null }),
      }),
    );
    expect(result.version.learningNote).toBeNull();
  });

  it('rejects moving an analyzed version back to published', async () => {
    const { service, mocks } = createService();
    mocks.contentChannelVersion.findFirst.mockResolvedValue({
      id: 'version-id',
      revision: 1,
      status: 'analyzed',
      plannedDate: null,
      plannedTime: null,
      actualDate: new Date('2026-12-01T00:00:00.000Z'),
      actualTime: null,
      timeZone: 'UTC',
      postUrl: 'https://example.com/post',
      reviewDueDate: new Date('2026-12-08T00:00:00.000Z'),
      reviewDueDateOverridden: false,
      learningNote: 'What worked',
    });

    await expect(
      service.transitionVersion(user, 'version-id', { status: 'published' }),
    ).rejects.toThrow(ConflictException);
    expect(mocks.contentChannelVersion.updateMany).not.toHaveBeenCalled();
  });

  it('rejects reusing a live creation key with a different payload', async () => {
    const { service, transactionMocks } = createService();
    const key = '550e8400-e29b-41d4-a716-446655440011';
    transactionMocks.contentChannelVersion.findMany.mockResolvedValue([
      versionRow({
        creationKey: key,
        channelId: '550e8400-e29b-41d4-a716-446655440014',
      }),
    ]);

    await expect(
      service.createVersions(user, 'idea-id', {
        channelIds: ['550e8400-e29b-41d4-a716-446655440012'],
        idempotencyKey: key,
      }),
    ).rejects.toThrow(ConflictException);
    expect(transactionMocks.contentChannelVersion.create).not.toHaveBeenCalled();
  });

  it('returns the original versions when retrying a live creation key', async () => {
    const { service, transactionMocks } = createService();
    const key = '550e8400-e29b-41d4-a716-446655440011';
    const channelId = '550e8400-e29b-41d4-a716-446655440012';
    const previous = versionRow({ creationKey: key, channelId });
    transactionMocks.contentChannelVersion.findMany.mockResolvedValue([previous]);

    const result = await service.createVersions(user, 'idea-id', {
      channelIds: [channelId],
      idempotencyKey: key,
    });

    expect(result.versions).toHaveLength(1);
    expect(result.versions[0]?.id).toBe(previous.id);
    expect(transactionMocks.contentChannelVersion.create).not.toHaveBeenCalled();
    expect(transactionMocks.contentChannelVersion.updateMany).not.toHaveBeenCalled();
  });

  it('creates scheduled versions for a planned date with a saved time zone', async () => {
    const { service, transactionMocks } = createService();
    const channelId = '550e8400-e29b-41d4-a716-446655440012';
    const plannedDate = new Date('2026-12-30T00:00:00.000Z');
    const scheduled = versionRow({
      channelId,
      status: 'scheduled',
      plannedDate,
      timeZone: 'UTC',
    });
    transactionMocks.contentChannel.findMany.mockResolvedValue([
      { id: channelId },
    ]);
    transactionMocks.contentChannelVersion.create.mockResolvedValue(scheduled);

    const result = await service.createVersions(user, 'idea-id', {
      channelIds: [channelId],
      idempotencyKey: '550e8400-e29b-41d4-a716-446655440011',
      plannedDate: '2026-12-30',
      timeZone: 'UTC',
    });

    expect(transactionMocks.contentChannelVersion.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          status: 'scheduled',
          plannedDate,
          timeZone: 'UTC',
        }),
      }),
    );
    expect(result.versions[0]?.status).toBe('scheduled');
    expect(result.versions[0]?.plannedDate).toBe('2026-12-30');
  });

  it('rejects scheduling versions with an invalid time zone', async () => {
    const { service, transactionMocks } = createService();

    await expect(
      service.createVersions(user, 'idea-id', {
        channelIds: ['550e8400-e29b-41d4-a716-446655440012'],
        idempotencyKey: '550e8400-e29b-41d4-a716-446655440011',
        plannedDate: '2026-12-30',
        timeZone: 'invalid zone',
      }),
    ).rejects.toThrow(BadRequestException);
    expect(transactionMocks.contentChannelVersion.create).not.toHaveBeenCalled();
  });

  it('rejects reusing a live creation key with a different planned date', async () => {
    const { service, transactionMocks } = createService();
    const key = '550e8400-e29b-41d4-a716-446655440011';
    const channelId = '550e8400-e29b-41d4-a716-446655440012';
    transactionMocks.contentChannelVersion.findMany.mockResolvedValue([
      versionRow({
        creationKey: key,
        channelId,
        status: 'selected',
        plannedDate: null,
      }),
    ]);

    await expect(
      service.createVersions(user, 'idea-id', {
        channelIds: [channelId],
        idempotencyKey: key,
        plannedDate: '2026-12-30',
        timeZone: 'UTC',
      }),
    ).rejects.toThrow(ConflictException);
    expect(transactionMocks.contentChannelVersion.create).not.toHaveBeenCalled();
  });

  it('allows reusing a creation key after its 24 hour retry window', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-22T12:00:00.000Z'));
    const { service, transactionMocks } = createService();
    const key = '550e8400-e29b-41d4-a716-446655440011';
    const channelId = '550e8400-e29b-41d4-a716-446655440012';
    const expiredVersion = versionRow({
      creationKey: key,
      channelId,
      createdAt: new Date('2026-12-20T12:00:00.000Z'),
    });
    transactionMocks.contentChannelVersion.findMany
      .mockResolvedValueOnce([expiredVersion])
      .mockResolvedValueOnce([]);
    transactionMocks.contentChannel.findMany.mockResolvedValue([
      { id: channelId },
    ]);
    transactionMocks.contentChannelVersion.create.mockResolvedValue(
      versionRow({
        id: '550e8400-e29b-41d4-a716-446655440015',
        creationKey: key,
        channelId,
      }),
    );

    const result = await service.createVersions(user, 'idea-id', {
      channelIds: [channelId],
      idempotencyKey: key,
    });

    expect(transactionMocks.contentChannelVersion.updateMany).toHaveBeenCalledWith({
      where: {
        userId: user.id,
        creationKey: key,
        createdAt: { lt: new Date('2026-12-21T12:00:00.000Z') },
      },
      data: { creationKey: null },
    });
    expect(transactionMocks.contentChannelVersion.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          userId: user.id,
          ideaId: 'idea-id',
          channelId,
          creationKey: key,
          checklist: [
            {
              itemId: checklist[0]!.id,
              label: 'Accuracy',
              position: 0,
              checked: false,
            },
          ],
        }),
      }),
    );
    expect(result.versions[0]?.id).toBe(
      '550e8400-e29b-41d4-a716-446655440015',
    );
  });

  it('updates one checklist entry in the version JSON snapshot', async () => {
    const { service, mocks } = createService();
    mocks.contentChannelVersion.findFirst.mockResolvedValue({
      id: 'version-id',
      checklist: [
        { itemId: 'item-1', label: 'Accuracy', position: 0, checked: false },
        { itemId: 'item-2', label: 'Evidence', position: 1, checked: false },
      ],
    });
    mocks.contentChannelVersion.updateMany.mockResolvedValue({ count: 1 });

    await expect(
      service.setVersionChecklist(user, 'version-id', 'item-2', true),
    ).resolves.toEqual({ item: { itemId: 'item-2', checked: true } });
    expect(mocks.contentChannelVersion.updateMany).toHaveBeenCalledWith({
      where: {
        id: 'version-id',
        userId: user.id,
        archivedAt: null,
        idea: { is: { userId: user.id, archivedAt: null } },
        channel: { is: { userId: user.id } },
      },
      data: {
        checklist: [
          { itemId: 'item-1', label: 'Accuracy', position: 0, checked: false },
          { itemId: 'item-2', label: 'Evidence', position: 1, checked: true },
        ],
      },
    });
  });

  it('uses the profile time zone instead of an invalid request time zone', async () => {
    const { service, mocks, getProfile } = createService();
    getProfile.mockResolvedValue({ name: '', timezone: 'America/Los_Angeles' });
    mocks.contentChannelVersion.findMany.mockResolvedValue([]);

    await expect(
      service.getCalendar(user, { month: '2026-12', timeZone: 'invalid zone' }),
    ).resolves.toEqual({ month: '2026-12', versions: [] });
    expect(getProfile).toHaveBeenCalledWith(user);
    expect(mocks.contentChannelVersion.findMany).toHaveBeenCalledOnce();
  });

  it('returns every matching calendar version instead of truncating large months', async () => {
    const { service, mocks } = createService();
    mocks.contentChannelVersion.findMany.mockResolvedValue(
      Array.from({ length: 501 }, (_, index) =>
        versionRow({
          id: `550e8400-e29b-41d4-a716-${String(index + 1).padStart(12, '0')}`,
          plannedDate: new Date('2026-12-01T00:00:00.000Z'),
        }),
      ),
    );

    const result = await service.getCalendar(user, {
      month: '2026-12',
      timeZone: 'UTC',
    });

    expect(result.versions).toHaveLength(501);
    expect(mocks.contentChannelVersion.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          OR: [
            expect.objectContaining({
              status: { in: ['selected', 'draft', 'review', 'scheduled'] },
              plannedDate: {
                gte: new Date('2026-12-01T00:00:00.000Z'),
                lte: new Date('2026-12-31T00:00:00.000Z'),
              },
            }),
            expect.objectContaining({
              status: { in: ['published', 'analyzed'] },
              actualDate: {
                gte: new Date('2026-12-01T00:00:00.000Z'),
                lte: new Date('2026-12-31T00:00:00.000Z'),
              },
            }),
          ],
        }),
        include: expect.any(Object),
      }),
    );
    expect(
      mocks.contentChannelVersion.findMany.mock.calls[0]?.[0],
    ).not.toHaveProperty('take');
  });

  it('creates an already published idea and version in one request', async () => {
    const { service, transactionMocks, getProfile } = createService();
    getProfile.mockResolvedValue({ name: '', timezone: null });
    const channelId = '550e8400-e29b-41d4-a716-446655440012';
    const key = '550e8400-e29b-41d4-a716-446655440011';
    const idea = ideaRow({
      id: '550e8400-e29b-41d4-a716-446655440030',
      title: 'Already live',
      titleNormalized: 'already live',
      brief: null,
    });
    transactionMocks.contentIdea.create.mockResolvedValue(idea);
    const created = versionRow({
      id: '550e8400-e29b-41d4-a716-446655440031',
      ideaId: idea.id,
      channelId,
      status: 'published',
      actualDate: new Date('2026-12-01T00:00:00.000Z'),
      postUrl: 'https://example.com/post',
      reviewDueDate: new Date('2026-12-08T00:00:00.000Z'),
      timeZone: 'UTC',
      creationKey: key,
      idea,
    });
    transactionMocks.contentChannelVersion.create.mockResolvedValue(created);

    const result = await service.createPublishedContent(user, {
      title: 'Already live',
      channelId,
      actualDate: '2026-12-01',
      postUrl: 'https://example.com/post',
      idempotencyKey: key,
      timeZone: 'UTC',
    });

    expect(transactionMocks.contentIdea.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          userId: user.id,
          title: 'Already live',
          titleNormalized: 'already live',
          brief: null,
          pillarId: null,
        }),
      }),
    );
    expect(transactionMocks.contentChannelVersion.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          userId: user.id,
          ideaId: idea.id,
          channelId,
          status: 'published',
          actualDate: new Date('2026-12-01T00:00:00.000Z'),
          postUrl: 'https://example.com/post',
          reviewDueDate: new Date('2026-12-08T00:00:00.000Z'),
          reviewDueDateOverridden: false,
          timeZone: 'UTC',
          creationKey: key,
          checklist: [
            {
              itemId: checklist[0]!.id,
              label: 'Accuracy',
              position: 0,
              checked: false,
            },
          ],
        }),
      }),
    );
    expect(result.idea.id).toBe(idea.id);
    expect(result.version.status).toBe('published');
  });

  it('returns the original published content when retrying a live key', async () => {
    const { service, transactionMocks } = createService();
    const channelId = '550e8400-e29b-41d4-a716-446655440012';
    const key = '550e8400-e29b-41d4-a716-446655440011';
    const idea = ideaRow({
      brief: null,
      title: 'Already live',
      titleNormalized: 'already live',
    });
    const previous = versionRow({
      creationKey: key,
      channelId,
      status: 'published',
      actualDate: new Date('2026-12-01T00:00:00.000Z'),
      postUrl: 'https://example.com/post',
      idea,
    });
    transactionMocks.contentChannelVersion.findMany.mockResolvedValue([
      previous,
    ]);

    const result = await service.createPublishedContent(user, {
      title: 'Already live',
      channelId,
      actualDate: '2026-12-01',
      postUrl: 'https://example.com/post',
      idempotencyKey: key,
      timeZone: 'UTC',
    });

    expect(result.version.id).toBe(previous.id);
    expect(transactionMocks.contentIdea.create).not.toHaveBeenCalled();
    expect(transactionMocks.contentChannelVersion.create).not.toHaveBeenCalled();
  });

  it('rejects reusing a live key with a different published payload', async () => {
    const { service, transactionMocks } = createService();
    const channelId = '550e8400-e29b-41d4-a716-446655440012';
    const key = '550e8400-e29b-41d4-a716-446655440011';
    transactionMocks.contentChannelVersion.findMany.mockResolvedValue([
      versionRow({
        creationKey: key,
        channelId,
        status: 'published',
        actualDate: new Date('2026-12-01T00:00:00.000Z'),
        postUrl: 'https://example.com/post',
        idea: ideaRow({ brief: null, title: 'Already live' }),
      }),
    ]);

    await expect(
      service.createPublishedContent(user, {
        title: 'A different title',
        channelId,
        actualDate: '2026-12-01',
        postUrl: 'https://example.com/post',
        idempotencyKey: key,
        timeZone: 'UTC',
      }),
    ).rejects.toThrow(ConflictException);
    expect(transactionMocks.contentChannelVersion.create).not.toHaveBeenCalled();
  });

  it('rejects a duplicate idea title when adding published content', async () => {
    const { service, mocks, transactionMocks } = createService();
    const channelId = '550e8400-e29b-41d4-a716-446655440012';
    transactionMocks.contentChannelVersion.create.mockRejectedValue({
      code: 'P2002',
    });
    mocks.contentChannelVersion.findMany.mockResolvedValue([]);

    await expect(
      service.createPublishedContent(user, {
        title: 'Already live',
        channelId,
        actualDate: '2026-12-01',
        postUrl: 'https://example.com/post',
        idempotencyKey: '550e8400-e29b-41d4-a716-446655440011',
        timeZone: 'UTC',
      }),
    ).rejects.toThrow(ConflictException);
  });
});

describe('createContentIdeaSchema', () => {
  it('accepts HTTP and HTTPS evidence links but rejects other schemes', () => {
    const base = { title: 'A valid idea' };

    expect(
      createContentIdeaSchema.safeParse({
        ...base,
        evidenceLinks: [{ url: 'https://example.com/source' }],
      }).success,
    ).toBe(true);
    expect(
      createContentIdeaSchema.safeParse({
        ...base,
        evidenceLinks: [{ url: 'ftp://example.com/source' }],
      }).success,
    ).toBe(false);
  });
});

describe('createContentVersionsSchema', () => {
  const base = {
    channelIds: ['550e8400-e29b-41d4-a716-446655440012'],
    idempotencyKey: '550e8400-e29b-41d4-a716-446655440011',
  };

  it('accepts an optional planned date and time zone', () => {
    expect(
      createContentVersionsSchema.safeParse({
        ...base,
        plannedDate: '2026-12-30',
        timeZone: 'UTC',
      }).success,
    ).toBe(true);
  });

  it('rejects a planned date in the wrong format', () => {
    expect(
      createContentVersionsSchema.safeParse({
        ...base,
        plannedDate: '30-12-2026',
      }).success,
    ).toBe(false);
  });
});

describe('createPublishedContentSchema', () => {
  const base = {
    title: 'Already published post',
    channelId: '550e8400-e29b-41d4-a716-446655440012',
    actualDate: '2026-12-01',
    postUrl: 'https://example.com/post',
    idempotencyKey: '550e8400-e29b-41d4-a716-446655440011',
  };

  it('accepts a complete published content request', () => {
    expect(createPublishedContentSchema.safeParse(base).success).toBe(true);
  });

  it('rejects non HTTP publication links', () => {
    expect(
      createPublishedContentSchema.safeParse({
        ...base,
        postUrl: 'ftp://example.com/post',
      }).success,
    ).toBe(false);
  });
});
