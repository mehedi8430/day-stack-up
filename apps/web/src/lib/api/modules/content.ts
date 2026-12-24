import type { ApiRequest } from "../request";
import type {
  ContentCalendar,
  ContentChecklistPage,
  ContentGoalResult,
  ContentIdeasPage,
  ContentIdeasQuery,
  ContentChannelsPage,
  ContentOverview,
  ContentPillarsPage,
  ContentSetupInput,
  ContentSetupResult,
  ContentVersionsPage,
  ContentVersionsQuery,
  CreateContentIdeaInput,
  CreateContentVersionsInput,
  CreatePublishedContentInput,
  ContentIdea,
  ContentVersion,
  SaveContentChannelInput,
  SaveContentChecklistInput,
  SaveContentPillarInput,
  SaveContentResultsInput,
  TransitionContentVersionInput,
  UpdateContentVersionInput,
  ContentGoalInput,
} from "../contracts";
import { apiPaths } from "../paths";

export function createContentApi(request: ApiRequest) {
  return {
    setup: (input: ContentSetupInput) =>
      request<ContentSetupResult>("POST", apiPaths.content.setup, input),
    getOverview: (timeZone?: string) =>
      request<ContentOverview>(
        "GET",
        apiPaths.content.overview(timeZone ? { timeZone } : {}),
      ),
    getChannels: (
      query: {
        cursor?: string;
        pageSize?: number;
        includeArchived?: boolean;
      } = {},
    ) =>
      request<ContentChannelsPage>("GET", apiPaths.content.channels(query)),
    createChannel: (input: SaveContentChannelInput) =>
      request<{ channel: ContentChannelsPage["channels"][number] }>(
        "POST",
        "/content/channels",
        input,
      ),
    updateChannel: (input: SaveContentChannelInput & { id: string }) =>
      request<{ channel: ContentChannelsPage["channels"][number] }>(
        "PATCH",
        "/content/channels",
        input,
      ),
    archiveChannel: (id: string) =>
      request("POST", apiPaths.content.channelArchive(id)),
    restoreChannel: (id: string) =>
      request("POST", apiPaths.content.channelRestore(id)),
    getPillars: (
      query: {
        cursor?: string;
        pageSize?: number;
        includeArchived?: boolean;
      } = {},
    ) =>
      request<ContentPillarsPage>("GET", apiPaths.content.pillars(query)),
    createPillar: (input: SaveContentPillarInput) =>
      request<{ pillar: ContentPillarsPage["pillars"][number] }>(
        "POST",
        "/content/pillars",
        input,
      ),
    updatePillar: (input: SaveContentPillarInput & { id: string }) =>
      request<{ pillar: ContentPillarsPage["pillars"][number] }>(
        "PATCH",
        "/content/pillars",
        input,
      ),
    archivePillar: (id: string) =>
      request("POST", apiPaths.content.pillarArchive(id)),
    restorePillar: (id: string) =>
      request("POST", apiPaths.content.pillarRestore(id)),
    getChecklist: (
      query: {
        cursor?: string;
        pageSize?: number;
        includeArchived?: boolean;
      } = {},
    ) =>
      request<ContentChecklistPage>("GET", apiPaths.content.checklist(query)),
    createChecklistItem: (input: SaveContentChecklistInput) =>
      request<{ item: ContentChecklistPage["checklist"][number] }>(
        "POST",
        "/content/checklist",
        input,
      ),
    updateChecklistItem: (
      input: SaveContentChecklistInput & { id: string },
    ) =>
      request<{ item: ContentChecklistPage["checklist"][number] }>(
        "PATCH",
        "/content/checklist",
        input,
      ),
    archiveChecklistItem: (id: string) =>
      request("POST", apiPaths.content.checklistArchive(id)),
    restoreChecklistItem: (id: string) =>
      request("POST", apiPaths.content.checklistRestore(id)),
    getIdeas: (query: ContentIdeasQuery = {}) =>
      request<ContentIdeasPage>("GET", apiPaths.content.ideas(query)),
    createIdea: (input: CreateContentIdeaInput) =>
      request<{ idea: ContentIdea }>("POST", apiPaths.content.ideas(), input),
    updateIdea: (id: string, input: CreateContentIdeaInput) =>
      request<{ idea: ContentIdea }>(
        "PATCH",
        apiPaths.content.idea(id),
        input,
      ),
    archiveIdea: (id: string) =>
      request("POST", apiPaths.content.ideaArchive(id)),
    restoreIdea: (id: string) =>
      request("POST", apiPaths.content.ideaRestore(id)),
    createVersions: (id: string, input: CreateContentVersionsInput) =>
      request<{ versions: ContentVersion[] }>(
        "POST",
        apiPaths.content.ideaVersions(id),
        input,
      ),
    createPublishedContent: (input: CreatePublishedContentInput) =>
      request<{ idea: ContentIdea; version: ContentVersion }>(
        "POST",
        apiPaths.content.published,
        input,
      ),
    getVersions: (query: ContentVersionsQuery = {}) =>
      request<ContentVersionsPage>(
        "GET",
        apiPaths.content.versions(query),
      ),
    getVersion: (id: string) =>
      request<{ version: ContentVersion }>(
        "GET",
        apiPaths.content.version(id),
      ),
    updateVersion: (id: string, input: UpdateContentVersionInput) =>
      request<{ version: ContentVersion }>(
        "PATCH",
        apiPaths.content.version(id),
        input,
      ),
    transitionVersion: (id: string, input: TransitionContentVersionInput) =>
      request<{ version: ContentVersion }>(
        "POST",
        apiPaths.content.versionTransition(id),
        input,
      ),
    saveResults: (id: string, input: SaveContentResultsInput) =>
      request<{ version: ContentVersion }>(
        "PUT",
        apiPaths.content.versionResults(id),
        input,
      ),
    setChecklist: (id: string, itemId: string, checked: boolean) =>
      request<{ item: { itemId: string; checked: boolean } }>(
        "PUT",
        apiPaths.content.versionChecklist(id, itemId),
        { checked },
      ),
    archiveVersion: (id: string) =>
      request<{ version: ContentVersion }>(
        "POST",
        apiPaths.content.versionArchive(id),
      ),
    restoreVersion: (id: string) =>
      request<{ version: ContentVersion }>(
        "POST",
        apiPaths.content.versionRestore(id),
      ),
    getCalendar: (query: {
      month: string;
      timeZone?: string;
      q?: string;
      channelId?: string;
      pillarId?: string;
      status?: ContentVersionsQuery["status"];
    }) =>
      request<ContentCalendar>("GET", apiPaths.content.calendar(query)),
    getGoal: (timeZone?: string) =>
      request<ContentGoalResult>(
        "GET",
        apiPaths.content.goal(timeZone ? { timeZone } : {}),
      ),
    saveGoal: (input: ContentGoalInput) =>
      request<ContentGoalResult>("PUT", apiPaths.content.saveGoal, input),
  };
}
