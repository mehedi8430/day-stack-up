import type { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import type { SupabaseClient } from '@supabase/supabase-js';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { AppModule } from './../src/app.module.js';
import { SUPABASE_AUTH_CLIENT } from './../src/auth/supabase-auth.service.js';
import { AVATAR_ERROR } from './../src/common/api-contracts.js';
import { PrismaService } from './../src/database/prisma.service.js';

const USER_A = {
  id: '11111111-1111-4111-8111-111111111111',
  email: 'isolation-a@example.test',
};
const USER_B = {
  id: '22222222-2222-4222-8222-222222222222',
  email: 'isolation-b@example.test',
};
const TOKEN_A = 'user-isolation-token-a';
const TOKEN_B = 'user-isolation-token-b';
const TASK_DATE = '2026-11-21';
const AVATAR_B = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x42,
]);
const AVATAR_A = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x41,
]);

/**
 * Opt-in because it seeds and removes synthetic rows in the local Docker
 * Postgres. Run with API_ISOLATION_E2E=1 npm run test:e2e:api.
 */
const runIsolationE2e = process.env.API_ISOLATION_E2E === '1';
const describeIsolation = runIsolationE2e ? describe : describe.skip;

describeIsolation('User isolation (e2e, opt-in)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let habitAId: string;
  let habitBId: string;
  let taskAId: string;
  let taskBId: string;
  let sessionBId: string;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(SUPABASE_AUTH_CLIENT)
      .useValue({
        auth: {
          getUser: async (token: string) => {
            if (token === TOKEN_A) {
              return { data: { user: USER_A }, error: null };
            }
            if (token === TOKEN_B) {
              return { data: { user: USER_B }, error: null };
            }
            return {
              data: { user: null },
              error: { message: 'Invalid JWT' },
            };
          },
        },
      } as unknown as SupabaseClient)
      .compile();

    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix('api');
    await app.init();
    prisma = app.get(PrismaService);

    // Remove leftovers from an interrupted earlier run, then seed synthetic
    // users. The real project's rows are never touched.
    await cleanupSyntheticRows();
    await prisma.authUser.createMany({ data: [USER_A, USER_B] });

    const date = new Date(`${TASK_DATE}T00:00:00.000Z`);
    const habitA = await prisma.habit.create({
      data: { userId: USER_A.id, name: 'A habit' },
    });
    const habitB = await prisma.habit.create({
      data: { userId: USER_B.id, name: 'B habit' },
    });
    const taskA = await prisma.dailyPlannerTask.create({
      data: { userId: USER_A.id, title: 'A task', date },
    });
    const taskB = await prisma.dailyPlannerTask.create({
      data: { userId: USER_B.id, title: 'B task', date },
    });
    const sessionB = await prisma.focusSession.create({
      data: {
        userId: USER_B.id,
        taskId: taskB.id,
        status: 'running',
        startedAt: new Date(),
        segmentStartedAt: new Date(),
      },
    });

    await prisma.completion.create({
      data: { userId: USER_B.id, habitId: habitB.id, date, completed: true },
    });
    await prisma.habitTopic.create({
      data: { userId: USER_B.id, habitId: habitB.id, title: 'B milestone' },
    });
    await prisma.userSetting.create({
      data: {
        userId: USER_A.id,
        key: 'work-goals',
        value: { dailyTargetMinutes: 120, workdaysPerWeek: 2 },
      },
    });
    await prisma.userSetting.create({
      data: {
        userId: USER_B.id,
        key: 'work-goals',
        value: { dailyTargetMinutes: 480, workdaysPerWeek: 6 },
      },
    });
    await prisma.profileAvatar.create({
      data: {
        userId: USER_B.id,
        mimeType: 'image/png',
        data: AVATAR_B,
      },
    });

    habitAId = habitA.id;
    habitBId = habitB.id;
    taskAId = taskA.id;
    taskBId = taskB.id;
    sessionBId = sessionB.id;
  });

  afterAll(async () => {
    if (prisma) await cleanupSyntheticRows();
    if (app) await app.close();
  });

  async function cleanupSyntheticRows() {
    const ids = [USER_A.id, USER_B.id];
    // user_settings has no FK to auth.users, so it needs explicit cleanup.
    await prisma.userSetting.deleteMany({ where: { userId: { in: ids } } });
    // The remaining synthetic rows cascade from these two auth users.
    await prisma.authUser.deleteMany({ where: { id: { in: ids } } });
  }

  function asUser(token: string) {
    const authorize = <T extends { set: (name: string, value: string) => T }>(
      test: T,
    ) => test.set('Authorization', `Bearer ${token}`);
    return {
      get: (path: string) =>
        authorize(request(app.getHttpServer()).get(path)),
      post: (path: string) =>
        authorize(request(app.getHttpServer()).post(path)),
      put: (path: string) =>
        authorize(request(app.getHttpServer()).put(path)),
      delete: (path: string) =>
        authorize(request(app.getHttpServer()).delete(path)),
    };
  }

  it('returns only the authenticated user\'s habits, completions, and schedules', async () => {
    const response = await asUser(TOKEN_A)
      .get('/api/habits/initial-data')
      .expect(200);

    expect(response.body.habits.map((habit: { id: string }) => habit.id)).toEqual([
      habitAId,
    ]);
    expect(
      response.body.completions.map((row: { habit_id: string }) => row.habit_id),
    ).not.toContain(habitBId);
    expect(
      response.body.schedules.map((row: { habit_id: string }) => row.habit_id),
    ).not.toContain(habitBId);
  });

  it('refuses to toggle a completion for another user\'s habit', async () => {
    const response = await asUser(TOKEN_A)
      .post('/api/habits/completions/toggle')
      .send({ habitId: habitBId, date: TASK_DATE })
      .expect(404);

    expect(response.body.message).toBe('Habit not found.');
    expect(await prisma.completion.count({ where: { habitId: habitBId } })).toBe(1);
  });

  it('refuses to explicitly set a completion for another user\'s habit', async () => {
    const response = await asUser(TOKEN_A)
      .post('/api/habits/completions/set')
      .send({ habitId: habitBId, date: TASK_DATE, completed: true })
      .expect(404);

    expect(response.body.message).toBe('Habit not found.');
    expect(await prisma.completion.count({ where: { habitId: habitBId } })).toBe(1);
  });

  it('returns only the authenticated user\'s planner tasks', async () => {
    const response = await asUser(TOKEN_A)
      .get(`/api/planner/tasks?from=2026-11-15&to=${TASK_DATE}`)
      .expect(200);
    const tasks = response.body.tasks as { id: string; userId: string }[];

    expect(tasks.map((task) => task.id)).toEqual([taskAId]);
    expect(tasks.every((task) => task.userId === USER_A.id)).toBe(true);
    expect(tasks.map((task) => task.id)).not.toContain(taskBId);
  });

  it('cannot read milestones attached to another user\'s habit', async () => {
    const response = await asUser(TOKEN_A)
      .get(`/api/milestones/habits/${habitBId}`)
      .expect(200);

    expect(response.body).toEqual({ habit: null, milestones: [] });
  });

  it('returns only the authenticated user\'s work-goal settings', async () => {
    const response = await asUser(TOKEN_A)
      .get('/api/settings/work-goals')
      .expect(200);

    expect(response.body).toEqual({
      dailyTargetMinutes: 120,
      workdaysPerWeek: 2,
    });
  });

  it('does not expose or mutate another user\'s focus session', async () => {
    const active = await asUser(TOKEN_A).get('/api/focus/active').expect(200);
    expect(active.body.session).toBeNull();

    const finish = await asUser(TOKEN_A)
      .post(`/api/focus/sessions/${sessionBId}/finish`)
      .send({ markTaskDone: false })
      .expect(404);

    expect(finish.body.message).toBe('Focus session not found');
    const session = await prisma.focusSession.findUnique({
      where: { id: sessionBId },
    });
    expect(session?.status).toBe('running');
    expect(session?.userId).toBe(USER_B.id);
  });

  it('requires a bearer token for avatar reads', async () => {
    await request(app.getHttpServer())
      .get('/api/settings/avatar')
      .expect(401);
  });

  it('serves only the authenticated user\'s avatar', async () => {
    await request(app.getHttpServer())
      .get('/api/settings/avatar')
      .set('Authorization', `Bearer ${TOKEN_A}`)
      .expect(404);

    const response = await asUser(TOKEN_B)
      .get('/api/settings/avatar')
      .expect(200);

    expect(response.headers['content-type']).toMatch(/^image\/png/);
    expect(response.headers['cache-control']).toBe('private, no-store');
    expect(response.headers['x-content-type-options']).toBe('nosniff');
    expect(Buffer.from(response.body)).toEqual(AVATAR_B);
  });

  it('uploads, reads, rejects invalid files, and removes only the caller\'s avatar', async () => {
    const upload = await asUser(TOKEN_A)
      .put('/api/settings/avatar')
      .attach('avatar', AVATAR_A, {
        filename: 'avatar.png',
        contentType: 'image/png',
      })
      .expect(200);

    expect(upload.body).toMatchObject({
      success: true,
      avatar: { mimeType: 'image/png' },
    });
    expect(typeof upload.body.avatar.updatedAt).toBe('string');

    const ownAvatar = await asUser(TOKEN_A)
      .get('/api/settings/avatar')
      .expect(200);
    expect(Buffer.from(ownAvatar.body)).toEqual(AVATAR_A);

    const otherAvatar = await asUser(TOKEN_B)
      .get('/api/settings/avatar')
      .expect(200);
    expect(Buffer.from(otherAvatar.body)).toEqual(AVATAR_B);

    const invalid = await asUser(TOKEN_A)
      .put('/api/settings/avatar')
      .attach('avatar', Buffer.from('not an image'), {
        filename: 'fake.png',
        contentType: 'image/png',
      })
      .expect(400);
    expect(invalid.body.message).toBe(AVATAR_ERROR);

    await asUser(TOKEN_A).delete('/api/settings/avatar').expect(200).expect({
      success: true,
      avatar: null,
    });
    await asUser(TOKEN_A).get('/api/settings/avatar').expect(404);

    const remaining = await asUser(TOKEN_B)
      .get('/api/settings/avatar')
      .expect(200);
    expect(Buffer.from(remaining.body)).toEqual(AVATAR_B);
  });
});
