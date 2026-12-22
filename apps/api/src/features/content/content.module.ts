import { Module } from '@nestjs/common';
import { AuthModule } from '../../auth/auth.module.js';
import { SettingsModule } from '../settings/settings.module.js';
import { ContentController } from './content.controller.js';
import { ContentGoalsService } from './content-goals.service.js';
import { ContentIdeasService } from './content-ideas.service.js';
import { ContentService } from './content.service.js';
import { ContentSettingsService } from './content-settings.service.js';
import { ContentVersionCreationService } from './content-version-creation.service.js';
import { ContentVersionsService } from './content-versions.service.js';

@Module({
  imports: [AuthModule, SettingsModule],
  controllers: [ContentController],
  providers: [
    ContentService,
    ContentSettingsService,
    ContentIdeasService,
    ContentVersionCreationService,
    ContentVersionsService,
    ContentGoalsService,
  ],
  exports: [ContentService],
})
export class ContentModule {}
