import {
  type MiddlewareConsumer,
  Module,
  type NestModule,
} from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { AuthModule } from './auth/auth.module.js';
import { RequestLoggerMiddleware } from './common/request-logger.middleware.js';
import { DatabaseModule } from './database/database.module.js';
import { AnalyticsModule } from './features/analytics/analytics.module.js';
import { ContentModule } from './features/content/content.module.js';
import { FocusModule } from './features/focus/focus.module.js';
import { HabitsModule } from './features/habits/habits.module.js';
import { MilestonesModule } from './features/milestones/milestones.module.js';
import { PlannerModule } from './features/planner/planner.module.js';
import { SettingsModule } from './features/settings/settings.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['.env', '../../.env'],
    }),
    DatabaseModule,
    AuthModule,
    HabitsModule,
    PlannerModule,
    MilestonesModule,
    SettingsModule,
    FocusModule,
    AnalyticsModule,
    ContentModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    consumer.apply(RequestLoggerMiddleware).forRoutes('*');
  }
}
