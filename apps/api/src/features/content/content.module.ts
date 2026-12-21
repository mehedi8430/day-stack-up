import { Module } from '@nestjs/common';
import { AuthModule } from '../../auth/auth.module.js';
import { SettingsModule } from '../settings/settings.module.js';
import { ContentController } from './content.controller.js';
import { ContentService } from './content.service.js';

@Module({
  imports: [AuthModule, SettingsModule],
  controllers: [ContentController],
  providers: [ContentService],
  exports: [ContentService],
})
export class ContentModule {}
