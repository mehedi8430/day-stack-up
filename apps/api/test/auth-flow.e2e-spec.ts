import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import type { SupabaseClient } from '@supabase/supabase-js';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from './../src/app.module.js';
import { SUPABASE_AUTH_CLIENT_FACTORY } from './../src/auth/supabase-auth.service.js';

describe('Auth flow (e2e)', () => {
  let app: INestApplication<App>;

  beforeEach(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(SUPABASE_AUTH_CLIENT_FACTORY)
      .useValue(
        () =>
          ({
            auth: {
              getUser: vi.fn(async () => ({
                data: { user: null },
                error: { message: 'Invalid JWT' },
              })),
            },
          }) as unknown as SupabaseClient,
      )
      .compile();

    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix('api');
    await app.init();
  });

  afterEach(async () => {
    await app.close();
  });

  it('/api/health is public', () => {
    return request(app.getHttpServer())
      .get('/api/health')
      .expect(200)
      .expect({ status: 'ok' });
  });

  it('/api/habits/initial-data rejects a request without a bearer token', () => {
    return request(app.getHttpServer()).get('/api/habits/initial-data').expect(401);
  });

  it('/api/habits/initial-data rejects a tampered bearer token', () => {
    return request(app.getHttpServer())
      .get('/api/habits/initial-data')
      .set('Authorization', 'Bearer tampered-token')
      .expect(401);
  });
});
