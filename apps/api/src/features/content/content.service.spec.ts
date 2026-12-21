import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import type { AuthenticatedUser } from '../../auth/auth.types.js';
import type { PrismaService } from '../../database/prisma.service.js';
import type { SettingsService } from '../settings/settings.service.js';
import { createContentIdeaSchema } from './dto/create-content-idea.dto.js';
import { ContentService } from './content.service.js';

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

function createService() {
  const transactionMocks = {
    contentIdea: {
      updateMany: vi.fn().mockResolvedValue({ count: 1 }),
      findFirst: vi.fn().mockResolvedValue(ideaRow()),
    },
    contentEvidenceLink: {
      deleteMany: vi.fn().mockResolvedValue({ count: 0 }),
      createMany: vi.fn().mockResolvedValue({ count: 0 }),
    },
    contentWeeklyGoal: {
      createMany: vi.fn().mockResolvedValue({ count: 0 }),
      findUnique: vi.fn().mockResolvedValue(goal),
    },
    contentChecklistItem: {
      createMany: vi.fn().mockResolvedValue({ count: 0 }),
      findMany: vi.fn().mockResolvedValue(checklist),
    },
    contentBulkCreateRequest: {
      findUnique: vi.fn().mockResolvedValue(null),
      delete: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
    },
    contentChannelVersion: {
      findMany: vi.fn().mockResolvedValue([]),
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
      create: vi.fn(),
    },
    contentChannelVersion: {
      findFirst: vi.fn(),
      findMany: vi.fn(),
      updateMany: vi.fn(),
    },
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
    service: new ContentService(prisma, settingsService),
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
    mocks.contentIdea.findMany.mockResolvedValue([
      ideaRow(),
      ideaRow({
        id: '550e8400-e29b-41d4-a716-446655440004',
        title: 'Another project lesson',
      }),
    ]);

    const result = await service.getIdeas(user, {
      pageSize: 1,
      q: 'project',
    });

    expect(mocks.contentIdea.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          userId: user.id,
          archivedAt: null,
          title: { contains: 'project', mode: 'insensitive' },
        },
        orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }],
        take: 2,
      }),
    );
    expect(result.ideas).toHaveLength(1);
    expect(result.nextCursor).toBeTruthy();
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

    expect(mocks.contentIdea.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          userId: user.id,
          archivedAt: null,
          pillarId: '550e8400-e29b-41d4-a716-446655440006',
          versions: {
            some: {
              userId: user.id,
              archivedAt: null,
              channelId: '550e8400-e29b-41d4-a716-446655440005',
              status: 'scheduled',
              OR: [
                {
                  plannedDate: {
                    gte: new Date('2026-12-01T00:00:00.000Z'),
                    lte: new Date('2026-12-31T00:00:00.000Z'),
                  },
                },
                {
                  actualDate: {
                    gte: new Date('2026-12-01T00:00:00.000Z'),
                    lte: new Date('2026-12-31T00:00:00.000Z'),
                  },
                },
              ],
            },
          },
        },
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
    expect(mocks.contentIdea.findMany).not.toHaveBeenCalled();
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
          evidenceLinks: {
            create: [
              { url: 'https://example.com/source', label: 'Source' },
            ],
          },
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

  it('updates an idea and replaces its evidence links in one transaction', async () => {
    const { service, mocks, transactionMocks } = createService();

    await service.updateIdea(user, 'idea-id', {
    title: '  Updated idea ',
    evidenceLinks: [{ url: 'https://example.com/source', label: ' Source ' }],
    });

    expect(mocks.$transaction).toHaveBeenCalledOnce();
    expect(transactionMocks.contentIdea.updateMany).toHaveBeenCalledWith(
    expect.objectContaining({
      where: { id: 'idea-id', userId: user.id, archivedAt: null },
      data: expect.objectContaining({
        title: 'Updated idea',
        titleNormalized: 'updated idea',
      }),
    }),
    );
    expect(transactionMocks.contentEvidenceLink.deleteMany).toHaveBeenCalledWith({
    where: { contentIdeaId: 'idea-id' },
    });
    expect(transactionMocks.contentEvidenceLink.createMany).toHaveBeenCalledWith({
    data: [
      {
        contentIdeaId: 'idea-id',
        url: 'https://example.com/source',
        label: 'Source',
      },
    ],
    });
  });

  it('does not replace evidence links when the idea is not owned', async () => {
    const { service, transactionMocks } = createService();
    transactionMocks.contentIdea.updateMany.mockResolvedValue({ count: 0 });

    await expect(
    service.updateIdea(user, 'another-users-idea', {
      title: 'Updated idea',
      evidenceLinks: [],
    }),
    ).rejects.toThrow(NotFoundException);
    expect(transactionMocks.contentEvidenceLink.deleteMany).not.toHaveBeenCalled();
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

  it('rejects reusing a live bulk creation key with a different payload', async () => {
    const { service, transactionMocks } = createService();
    transactionMocks.contentBulkCreateRequest.findUnique.mockResolvedValue({
      id: 'request-id',
      userId: user.id,
      idempotencyKey: '550e8400-e29b-41d4-a716-446655440011',
      requestHash: 'a-different-request',
      createdVersionIds: [],
      expiresAt: new Date(Date.now() + 60_000),
    });

    await expect(
      service.createVersions(user, 'idea-id', {
        channelIds: ['550e8400-e29b-41d4-a716-446655440012'],
        idempotencyKey: '550e8400-e29b-41d4-a716-446655440011',
      }),
    ).rejects.toThrow(ConflictException);
    expect(transactionMocks.contentChannelVersion.findMany).not.toHaveBeenCalled();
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
