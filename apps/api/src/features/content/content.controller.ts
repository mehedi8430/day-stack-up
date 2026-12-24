import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import type { AuthenticatedUser } from '../../auth/auth.types.js';
import { CurrentUser } from '../../auth/current-user.decorator.js';
import { SupabaseAuthGuard } from '../../auth/supabase-auth.guard.js';
import type {
  ContentCalendarResult,
  ContentChannelsResult,
  ContentGoalResult,
  ContentIdeasResult,
  ContentOverviewResult,
  ContentPillarsResult,
  ContentSetupResult,
  ContentVersionsResult,
} from '../../common/api-contracts.js';
import { ContentService } from './content.service.js';
import {
  type CreateContentIdeaDto,
  createContentIdeaSchema,
} from './dto/create-content-idea.dto.js';
import {
  type CreateContentVersionsDto,
  createContentVersionsSchema,
} from './dto/create-content-versions.dto.js';
import {
  type CreatePublishedContentDto,
  createPublishedContentSchema,
} from './dto/create-published-content.dto.js';
import {
  type GetContentCalendarQueryDto,
  getContentCalendarQuerySchema,
} from './dto/get-content-calendar-query.dto.js';
import {
  type GetContentIdeasQueryDto,
  getContentIdeasQuerySchema,
} from './dto/get-content-ideas-query.dto.js';
import {
  type GetContentOverviewQueryDto,
  getContentOverviewQuerySchema,
} from './dto/get-content-overview-query.dto.js';
import {
  type GetContentResourcesQueryDto,
  getContentResourcesQuerySchema,
} from './dto/get-content-resources-query.dto.js';
import {
  type GetContentVersionsQueryDto,
  getContentVersionsQuerySchema,
} from './dto/get-content-versions-query.dto.js';
import {
  type GetContentGoalQueryDto,
  type SaveContentGoalDto,
  getContentGoalQuerySchema,
  saveContentGoalSchema,
} from './dto/save-content-goal.dto.js';
import {
  type SaveContentResultsDto,
  saveContentResultsSchema,
} from './dto/save-content-results.dto.js';
import {
  type SaveContentChannelDto,
  type SaveContentChecklistDto,
  type SaveContentPillarDto,
  saveContentChannelSchema,
  saveContentChecklistSchema,
  saveContentPillarSchema,
} from './dto/save-content-resource.dto.js';
import {
  type SetupContentDto,
  setupContentSchema,
} from './dto/setup-content.dto.js';
import {
  type TransitionContentVersionDto,
  transitionContentVersionSchema,
} from './dto/transition-content-version.dto.js';
import {
  type UpdateContentVersionDto,
  updateContentVersionSchema,
} from './dto/update-content-version.dto.js';

const setChecklistStateSchema = z.object({ checked: z.boolean() });

@ApiTags('content')
@ApiBearerAuth()
@Controller('content')
@UseGuards(SupabaseAuthGuard)
export class ContentController {
  constructor(private readonly contentService: ContentService) {}

  @Post('setup')
  setup(
    @CurrentUser() user: AuthenticatedUser,
    @Body({ schema: setupContentSchema }) body: SetupContentDto,
  ): Promise<ContentSetupResult> {
    return this.contentService.setup(user, body);
  }

  @Get('overview')
  getOverview(
    @CurrentUser() user: AuthenticatedUser,
    @Query({ schema: getContentOverviewQuerySchema })
    query: GetContentOverviewQueryDto,
  ): Promise<ContentOverviewResult> {
    return this.contentService.getOverview(user, query);
  }

  @Get('ideas')
  getIdeas(
    @CurrentUser() user: AuthenticatedUser,
    @Query({ schema: getContentIdeasQuerySchema })
    query: GetContentIdeasQueryDto,
  ): Promise<ContentIdeasResult> {
    return this.contentService.getIdeas(user, query);
  }

  @Post('ideas')
  createIdea(
    @CurrentUser() user: AuthenticatedUser,
    @Body({ schema: createContentIdeaSchema }) body: CreateContentIdeaDto,
  ): Promise<{ idea: ContentIdeasResult['ideas'][number] }> {
    return this.contentService.createIdea(user, body);
  }

  @Patch('ideas/:id')
  updateIdea(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body({ schema: createContentIdeaSchema }) body: CreateContentIdeaDto,
  ) {
    return this.contentService.updateIdea(user, id, body);
  }

  @Post('ideas/:id/archive')
  archiveIdea(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.contentService.setIdeaArchived(user, id, true);
  }

  @Post('ideas/:id/restore')
  restoreIdea(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.contentService.setIdeaArchived(user, id, false);
  }

  @Post('ideas/:id/versions')
  createVersions(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body({ schema: createContentVersionsSchema })
    body: CreateContentVersionsDto,
  ) {
    return this.contentService.createVersions(user, id, body);
  }

  @Post('published')
  createPublishedContent(
    @CurrentUser() user: AuthenticatedUser,
    @Body({ schema: createPublishedContentSchema })
    body: CreatePublishedContentDto,
  ) {
    return this.contentService.createPublishedContent(user, body);
  }

  @Get('versions')
  getVersions(
    @CurrentUser() user: AuthenticatedUser,
    @Query({ schema: getContentVersionsQuerySchema })
    query: GetContentVersionsQueryDto,
  ): Promise<ContentVersionsResult> {
    return this.contentService.getVersions(user, query);
  }

  @Get('versions/:id')
  getVersion(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
  ) {
    return this.contentService.getVersion(user, id);
  }

  @Patch('versions/:id')
  updateVersion(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body({ schema: updateContentVersionSchema }) body: UpdateContentVersionDto,
  ) {
    return this.contentService.updateVersion(user, id, body);
  }

  @Post('versions/:id/transition')
  transitionVersion(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body({ schema: transitionContentVersionSchema })
    body: TransitionContentVersionDto,
  ) {
    return this.contentService.transitionVersion(user, id, body);
  }

  @Put('versions/:id/results')
  saveResults(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body({ schema: saveContentResultsSchema }) body: SaveContentResultsDto,
  ) {
    return this.contentService.saveResults(user, id, body);
  }

  @Put('versions/:id/checklist/:itemId')
  setVersionChecklist(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Param('itemId') itemId: string,
    @Body({ schema: setChecklistStateSchema }) body: { checked: boolean },
  ) {
    return this.contentService.setVersionChecklist(user, id, itemId, body.checked);
  }

  @Post('versions/:id/archive')
  archiveVersion(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
  ) {
    return this.contentService.setVersionArchived(user, id, true);
  }

  @Post('versions/:id/restore')
  restoreVersion(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
  ) {
    return this.contentService.setVersionArchived(user, id, false);
  }

  @Get('channels')
  getChannels(
    @CurrentUser() user: AuthenticatedUser,
    @Query({ schema: getContentResourcesQuerySchema })
    query: GetContentResourcesQueryDto,
  ): Promise<ContentChannelsResult> {
    return this.contentService.getChannels(user, query);
  }

  @Post('channels')
  createChannel(
    @CurrentUser() user: AuthenticatedUser,
    @Body({ schema: saveContentChannelSchema }) body: SaveContentChannelDto,
  ) {
    return this.contentService.saveChannel(user, body);
  }

  @Patch('channels')
  updateChannel(
    @CurrentUser() user: AuthenticatedUser,
    @Body({ schema: saveContentChannelSchema }) body: SaveContentChannelDto,
  ) {
    if (!body.id) throw new BadRequestException('An ID is required to update a channel.');
    return this.contentService.saveChannel(user, body);
  }

  @Post('channels/:id/archive')
  archiveChannel(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
  ) {
    return this.contentService.setChannelArchived(user, id, true);
  }

  @Post('channels/:id/restore')
  restoreChannel(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
  ) {
    return this.contentService.setChannelArchived(user, id, false);
  }

  @Get('pillars')
  getPillars(
    @CurrentUser() user: AuthenticatedUser,
    @Query({ schema: getContentResourcesQuerySchema })
    query: GetContentResourcesQueryDto,
  ): Promise<ContentPillarsResult> {
    return this.contentService.getPillars(user, query);
  }

  @Post('pillars')
  createPillar(
    @CurrentUser() user: AuthenticatedUser,
    @Body({ schema: saveContentPillarSchema }) body: SaveContentPillarDto,
  ) {
    return this.contentService.savePillar(user, body);
  }

  @Patch('pillars')
  updatePillar(
    @CurrentUser() user: AuthenticatedUser,
    @Body({ schema: saveContentPillarSchema }) body: SaveContentPillarDto,
  ) {
    if (!body.id) throw new BadRequestException('An ID is required to update a pillar.');
    return this.contentService.savePillar(user, body);
  }

  @Post('pillars/:id/archive')
  archivePillar(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
  ) {
    return this.contentService.setPillarArchived(user, id, true);
  }

  @Post('pillars/:id/restore')
  restorePillar(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
  ) {
    return this.contentService.setPillarArchived(user, id, false);
  }

  @Get('checklist')
  getChecklist(
    @CurrentUser() user: AuthenticatedUser,
    @Query({ schema: getContentResourcesQuerySchema })
    query: GetContentResourcesQueryDto,
  ) {
    return this.contentService.getChecklist(user, query);
  }

  @Post('checklist')
  createChecklistItem(
    @CurrentUser() user: AuthenticatedUser,
    @Body({ schema: saveContentChecklistSchema })
    body: SaveContentChecklistDto,
  ) {
    return this.contentService.saveChecklistItem(user, body);
  }

  @Patch('checklist')
  updateChecklistItem(
    @CurrentUser() user: AuthenticatedUser,
    @Body({ schema: saveContentChecklistSchema })
    body: SaveContentChecklistDto,
  ) {
    if (!body.id) {
      throw new BadRequestException('An ID is required to update a checklist item.');
    }
    return this.contentService.saveChecklistItem(user, body);
  }

  @Post('checklist/:id/archive')
  archiveChecklistItem(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
  ) {
    return this.contentService.setChecklistItemArchived(user, id, true);
  }

  @Post('checklist/:id/restore')
  restoreChecklistItem(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
  ) {
    return this.contentService.setChecklistItemArchived(user, id, false);
  }

  @Get('calendar')
  getCalendar(
    @CurrentUser() user: AuthenticatedUser,
    @Query({ schema: getContentCalendarQuerySchema })
    query: GetContentCalendarQueryDto,
  ): Promise<ContentCalendarResult> {
    return this.contentService.getCalendar(user, query);
  }

  @Get('goal')
  getGoal(
    @CurrentUser() user: AuthenticatedUser,
    @Query({ schema: getContentGoalQuerySchema })
    query: GetContentGoalQueryDto,
  ): Promise<ContentGoalResult> {
    return this.contentService.getGoal(user, query);
  }

  @Put('goal')
  saveGoal(
    @CurrentUser() user: AuthenticatedUser,
    @Body({ schema: saveContentGoalSchema }) body: SaveContentGoalDto,
  ): Promise<ContentGoalResult> {
    return this.contentService.saveGoal(user, body);
  }
}
