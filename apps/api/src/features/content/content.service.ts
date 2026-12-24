import { Injectable } from '@nestjs/common';
import type { AuthenticatedUser } from '../../auth/auth.types.js';
import type { CreateContentIdeaDto } from './dto/create-content-idea.dto.js';
import type { CreateContentVersionsDto } from './dto/create-content-versions.dto.js';
import type { CreatePublishedContentDto } from './dto/create-published-content.dto.js';
import type { GetContentCalendarQueryDto } from './dto/get-content-calendar-query.dto.js';
import type { GetContentIdeasQueryDto } from './dto/get-content-ideas-query.dto.js';
import type { GetContentOverviewQueryDto } from './dto/get-content-overview-query.dto.js';
import type { GetContentResourcesQueryDto } from './dto/get-content-resources-query.dto.js';
import type { GetContentVersionsQueryDto } from './dto/get-content-versions-query.dto.js';
import type {
  GetContentGoalQueryDto,
  SaveContentGoalDto,
} from './dto/save-content-goal.dto.js';
import type {
  SaveContentChannelDto,
  SaveContentChecklistDto,
  SaveContentPillarDto,
} from './dto/save-content-resource.dto.js';
import type { SaveContentResultsDto } from './dto/save-content-results.dto.js';
import type { SetupContentDto } from './dto/setup-content.dto.js';
import type { TransitionContentVersionDto } from './dto/transition-content-version.dto.js';
import type { UpdateContentVersionDto } from './dto/update-content-version.dto.js';
import { ContentGoalsService } from './content-goals.service.js';
import { ContentIdeasService } from './content-ideas.service.js';
import { ContentSettingsService } from './content-settings.service.js';
import { ContentVersionCreationService } from './content-version-creation.service.js';
import { ContentVersionsService } from './content-versions.service.js';

export { CONTENT_CHECKLIST_SEEDS } from './content-settings.service.js';

@Injectable()
export class ContentService {
  constructor(
    private readonly settings: ContentSettingsService,
    private readonly ideas: ContentIdeasService,
    private readonly versionCreation: ContentVersionCreationService,
    private readonly versions: ContentVersionsService,
    private readonly goals: ContentGoalsService,
  ) { }

  getChannels(user: AuthenticatedUser, query: GetContentResourcesQueryDto) {
    return this.settings.getChannels(user, query);
  }

  getPillars(user: AuthenticatedUser, query: GetContentResourcesQueryDto) {
    return this.settings.getPillars(user, query);
  }

  getChecklist(user: AuthenticatedUser, query: GetContentResourcesQueryDto) {
    return this.settings.getChecklist(user, query);
  }

  saveChannel(user: AuthenticatedUser, input: SaveContentChannelDto) {
    return this.settings.saveChannel(user, input);
  }

  savePillar(user: AuthenticatedUser, input: SaveContentPillarDto) {
    return this.settings.savePillar(user, input);
  }

  saveChecklistItem(user: AuthenticatedUser, input: SaveContentChecklistDto) {
    return this.settings.saveChecklistItem(user, input);
  }

  setChannelArchived(
    user: AuthenticatedUser,
    id: string,
    archived: boolean,
  ) {
    return this.settings.setChannelArchived(user, id, archived);
  }

  setPillarArchived(user: AuthenticatedUser, id: string, archived: boolean) {
    return this.settings.setPillarArchived(user, id, archived);
  }

  setChecklistItemArchived(
    user: AuthenticatedUser,
    id: string,
    archived: boolean,
  ) {
    return this.settings.setChecklistItemArchived(user, id, archived);
  }

  setup(user: AuthenticatedUser, input: SetupContentDto) {
    return this.settings.setup(user, input);
  }

  getIdeas(user: AuthenticatedUser, query: GetContentIdeasQueryDto) {
    return this.ideas.getIdeas(user, query);
  }

  createIdea(user: AuthenticatedUser, input: CreateContentIdeaDto) {
    return this.ideas.createIdea(user, input);
  }

  updateIdea(
    user: AuthenticatedUser,
    id: string,
    input: CreateContentIdeaDto,
  ) {
    return this.ideas.updateIdea(user, id, input);
  }

  setIdeaArchived(user: AuthenticatedUser, id: string, archived: boolean) {
    return this.ideas.setIdeaArchived(user, id, archived);
  }

  createVersions(
    user: AuthenticatedUser,
    ideaId: string,
    input: CreateContentVersionsDto,
  ) {
    return this.versionCreation.createVersions(user, ideaId, input);
  }

  createPublishedContent(
    user: AuthenticatedUser,
    input: CreatePublishedContentDto,
  ) {
    return this.versionCreation.createPublishedContent(user, input);
  }

  getVersions(user: AuthenticatedUser, query: GetContentVersionsQueryDto) {
    return this.versions.getVersions(user, query);
  }

  getVersion(user: AuthenticatedUser, id: string) {
    return this.versions.getVersion(user, id);
  }

  updateVersion(
    user: AuthenticatedUser,
    id: string,
    input: UpdateContentVersionDto,
  ) {
    return this.versions.updateVersion(user, id, input);
  }

  transitionVersion(
    user: AuthenticatedUser,
    id: string,
    input: TransitionContentVersionDto,
  ) {
    return this.versions.transitionVersion(user, id, input);
  }

  saveResults(
    user: AuthenticatedUser,
    id: string,
    input: SaveContentResultsDto,
  ) {
    return this.versions.saveResults(user, id, input);
  }

  setVersionChecklist(
    user: AuthenticatedUser,
    id: string,
    itemId: string,
    checked: boolean,
  ) {
    return this.versions.setVersionChecklist(user, id, itemId, checked);
  }

  setVersionArchived(user: AuthenticatedUser, id: string, archived: boolean) {
    return this.versions.setVersionArchived(user, id, archived);
  }

  getOverview(user: AuthenticatedUser, query: GetContentOverviewQueryDto) {
    return this.goals.getOverview(user, query);
  }

  getCalendar(user: AuthenticatedUser, query: GetContentCalendarQueryDto) {
    return this.goals.getCalendar(user, query);
  }

  getGoal(user: AuthenticatedUser, query: GetContentGoalQueryDto) {
    return this.goals.getGoal(user, query);
  }

  saveGoal(user: AuthenticatedUser, input: SaveContentGoalDto) {
    return this.goals.saveGoal(user, input);
  }
}
