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
export type HabitCreateResult = { success: true; habit: Habit };

export interface PlannerTaskCreateInput {
  title: string;
  date: string;
  startTime?: string;
  priority: PlannerPriority;
  notes?: string;
}
export interface PlannerTaskUpdateInput {
  title?: string;
  startTime?: string | null;
  durationMinutes?: number | null;
  priority?: PlannerPriority;
  status?: PlannerStatus;
  notes?: string | null;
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
