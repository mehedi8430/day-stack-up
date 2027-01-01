import type {
  Habit,
  HabitMilestone,
  MilestoneStatus,
} from "@/lib/types";
import type { HabitScheduleRow } from "@/types/habit-progress-types";
import type {
  PlannerPriority,
  PlannerStatus,
  PlannerTask,
  PlannerTaskPatch,
} from "@/lib/planner-types";
import type { ProfileSettings, WorkGoalSettings } from "@/lib/settings";
import type { FocusMutationResult, FocusSession } from "@/lib/focus-types";

export type {
  Habit,
  HabitMilestone,
  HabitScheduleRow,
  MilestoneStatus,
  PlannerPriority,
  PlannerStatus,
  PlannerTask,
  PlannerTaskPatch,
  ProfileSettings,
  WorkGoalSettings,
  FocusMutationResult,
  FocusSession,
};

export interface AuthenticatedUser {
  id: string;
  email?: string | null;
}

export interface CompletionRow {
  habit_id: string;
  date: string;
  completed: boolean;
}

export interface HabitInitialData {
  user: AuthenticatedUser | null;
  habits: Habit[];
  completions: CompletionRow[];
  schedules: HabitScheduleRow[];
}

export interface HabitCreateInput {
  name: string;
  category?: string;
  goal?: string;
  weeklyTarget: number;
}

export type HabitUpdateInput = HabitCreateInput;
export interface HabitReorderInput {
  ids: string[];
}
export interface CompletionToggleInput {
  habitId: string;
  date: string;
}
export interface CompletionSetInput extends CompletionToggleInput {
  completed: boolean;
}

export interface SuccessResult {
  success: true;
}
export type HabitMutationResult = SuccessResult;
export interface HabitResult {
  success: true;
  habit: Habit;
}
export type HabitCreateResult = HabitResult;

export interface PlannerTaskCreateInput {
  title: string;
  date: string;
  startTime?: string;
  priority: PlannerPriority;
  notes?: string;
  habitId?: string | null;
  isDeepWork?: boolean;
}
export interface PlannerTaskUpdateInput {
  title?: string;
  startTime?: string | null;
  durationMinutes?: number | null;
  priority?: PlannerPriority;
  status?: PlannerStatus;
  notes?: string | null;
  habitId?: string | null;
  isDeepWork?: boolean;
}
export interface PlannerTaskReorderInput {
  ids: string[];
}
export interface PlannerTaskMoveInput {
  date: string;
}
export interface DateRangeQuery {
  from: string;
  to: string;
}

export interface PlannerTasksResult {
  tasks: PlannerTask[];
}
export type PlannerTaskResult = { task: PlannerTask };

export interface MilestoneSummary {
  id: string;
  name: string;
  goal: string;
  category: string;
}
export interface MilestoneListResult {
  habit: MilestoneSummary | null;
  milestones: HabitMilestone[];
}
export interface MilestoneInput {
  title: string;
  status: MilestoneStatus;
  startDate?: string | null;
  targetDate?: string | null;
  details?: string;
  resources?: string;
}
export interface MilestoneReorderInput {
  ids: string[];
}
export type MilestoneResult = { success: true; milestone: HabitMilestone };

export type WorkGoalSettingsResult = {
  success: true;
  settings: WorkGoalSettings;
};

export type ProfileSettingsResult = {
  success: true;
  profile: ProfileSettings;
};

export interface ProfileAvatar {
  mimeType: string;
  updatedAt: string;
}

export type ProfileAvatarResult = {
  success: true;
  avatar: ProfileAvatar | null;
};

export interface ProfileAvatarImage {
  data: ArrayBuffer;
  mimeType: string;
}

export interface PomodoroSettings {
  focusMinutes: number;
  shortBreakMinutes: number;
  longBreakMinutes: number;
}
export interface FocusActiveResult {
  session: FocusSession | null;
}
export type FocusMutationResponse = FocusMutationResult;

export interface AnalyticsOverview {
  habits: Habit[];
  completions: CompletionRow[];
  schedules: HabitScheduleRow[];
  plannerTasks: PlannerTask[];
  workGoals: WorkGoalSettings;
}

export type ContentVersionStatus =
  | "selected"
  | "draft"
  | "review"
  | "scheduled"
  | "published"
  | "analyzed";

export interface ContentChecklistItem {
  id: string;
  label: string;
  position: number;
  archivedAt?: string;
}

export interface ContentWeeklyGoal {
  effectiveWeekStart: string;
  weeklyTarget: number;
}

export interface ContentSetupInput {
  timeZone?: string;
}

export interface ContentSetupResult {
  goal: ContentWeeklyGoal;
  checklist: ContentChecklistItem[];
}

export interface ContentChannel {
  id: string;
  name: string;
  profileUrl: string | null;
  archivedAt?: string;
}

export interface ContentPillar {
  id: string;
  name: string;
  description: string | null;
  archivedAt?: string;
}

export interface ContentChannelsPage {
  channels: ContentChannel[];
  nextCursor: string | null;
  pageSize: number;
}

export interface ContentPillarsPage {
  pillars: ContentPillar[];
  nextCursor: string | null;
  pageSize: number;
}

export interface ContentChecklistPage {
  checklist: ContentChecklistItem[];
  nextCursor: string | null;
  pageSize: number;
}

export interface ContentIdeaEvidenceLink {
  id: string;
  url: string;
  label: string | null;
}

export interface ContentIdea {
  id: string;
  title: string;
  brief: string | null;
  evidenceNote: string | null;
  pillar: { id: string; name: string } | null;
  evidenceLinks: ContentIdeaEvidenceLink[];
  archivedAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ContentIdeasQuery {
  cursor?: string;
  pageSize?: number;
  includeArchived?: boolean;
  q?: string;
  channelId?: string;
  pillarId?: string;
  status?: ContentVersionStatus;
  from?: string;
  to?: string;
}

export interface ContentIdeasPage {
  ideas: ContentIdea[];
  nextCursor: string | null;
  pageSize: number;
}

export interface CreateContentIdeaInput {
  title: string;
  brief?: string;
  pillarId?: string;
  evidenceNote?: string;
  evidenceLinks?: Array<{ url: string; label?: string }>;
}

export interface ContentVersionChecklist {
  itemId: string;
  label: string;
  position: number;
  checked: boolean;
}

export interface ContentVersionMetric {
  id: string;
  name: string;
  value: number;
}

export interface ContentVersion {
  id: string;
  ideaId: string;
  channelId: string;
  status: ContentVersionStatus;
  format: string | null;
  draftText: string | null;
  revision: number;
  plannedDate: string | null;
  plannedTime: string | null;
  actualDate: string | null;
  actualTime: string | null;
  timeZone: string | null;
  postUrl: string | null;
  reviewDueDate: string | null;
  reviewDueDateOverridden: boolean;
  learningNote: string | null;
  reviewedAt: string | null;
  archivedAt: string | null;
  createdAt: string;
  updatedAt: string;
  channel: { id: string; name: string };
  idea: ContentIdea;
  checklist: ContentVersionChecklist[];
  metrics: ContentVersionMetric[];
}

export interface ContentVersionsQuery {
  cursor?: string;
  pageSize?: number;
  includeArchived?: boolean;
  q?: string;
  ideaId?: string;
  channelId?: string;
  pillarId?: string;
  status?: ContentVersionStatus;
  from?: string;
  to?: string;
}

export interface ContentVersionsPage {
  versions: ContentVersion[];
  nextCursor: string | null;
  pageSize: number;
}

export interface ContentOverview {
  goal: ContentWeeklyGoal;
  publishedCount: number;
  upcoming: ContentVersion[];
  reviewsDue: ContentVersion[];
}

export interface ContentGoalResult {
  goal: ContentWeeklyGoal;
}

export interface ContentCalendarVersion extends ContentVersion {
  calendarDate: string;
}

export interface ContentCalendar {
  month: string;
  versions: ContentCalendarVersion[];
}

export interface SaveContentChannelInput {
  id?: string;
  name: string;
  profileUrl?: string | null;
}

export interface SaveContentPillarInput {
  id?: string;
  name: string;
  description?: string | null;
}

export interface SaveContentChecklistInput {
  id?: string;
  label: string;
  position?: number;
}

export interface CreateContentVersionsInput {
  channelIds: string[];
  idempotencyKey: string;
  plannedDate?: string;
  timeZone?: string;
}

export interface CreatePublishedContentInput {
  title: string;
  channelId: string;
  actualDate: string;
  actualTime?: string;
  postUrl: string;
  brief?: string;
  pillarId?: string;
  format?: string;
  timeZone?: string;
  idempotencyKey: string;
}

export interface UpdateContentVersionInput {
  expectedRevision: number;
  format?: string | null;
  draftText?: string | null;
  plannedDate?: string | null;
  plannedTime?: string | null;
  actualDate?: string | null;
  actualTime?: string | null;
  timeZone?: string;
  postUrl?: string | null;
  reviewDueDate?: string | null;
  learningNote?: string | null;
}

export interface TransitionContentVersionInput {
  status: ContentVersionStatus;
  plannedDate?: string | null;
  plannedTime?: string | null;
  actualDate?: string | null;
  actualTime?: string | null;
  timeZone?: string;
  postUrl?: string | null;
  learningNote?: string | null;
}

export interface SaveContentResultsInput {
  learningNote?: string | null;
  metrics: Array<{ name: string; value: number }>;
}

export interface ContentGoalInput {
  weeklyTarget: number;
  timeZone?: string;
}
