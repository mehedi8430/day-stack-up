import type { z } from 'zod';
import type { AuthenticatedUser } from '../auth/auth.types.js';
import type * as schemas from './zod-schemas.js';

export const WEEKLY_TARGET_ERROR =
  'Weekly target must be between 1 and 7 days.';
export const DATE_ERROR = 'Date must use YYYY-MM-DD';
export const TITLE_ERROR = 'Title is required';
export const PLANNER_TIME_ERROR = 'Start time must be a valid time';
export const PLANNER_DURATION_ERROR =
  'Time worked must be a positive whole number of minutes';
export const SETTINGS_ERROR =
  'Set a daily target from 15 minutes to 24 hours in 15-minute increments, and choose 1–7 workdays per week.';
export const PROFILE_ERROR =
  'Set a name of 80 characters or fewer and a valid IANA timezone.';
export const AVATAR_ERROR =
  'Upload a JPEG, PNG, WebP, or GIF image up to 2 MB.';
export const POMODORO_ERROR = 'Invalid Pomodoro durations';

export type DateString = z.infer<typeof schemas.dateStringSchema>;
export type WeeklyTarget = z.infer<typeof schemas.weeklyTargetSchema>;

export type PlannerPriority = z.infer<typeof schemas.plannerPrioritySchema>;
export type PlannerStatus = z.infer<typeof schemas.plannerStatusSchema>;
export type MilestoneStatus = z.infer<typeof schemas.milestoneStatusSchema>;

export interface AnalyticsOverview {
  habits: HabitDto[];
  completions: CompletionRow[];
  schedules: HabitScheduleRow[];
  plannerTasks: PlannerTask[];
  workGoals: WorkGoalSettings;
}

export interface HabitDto {
  id: string;
  name: string;
  goal: string;
  notes: string | null;
  category: string;
  order: number;
  createdAt: string;
  weeklyTarget: number;
}

export interface CompletionRow {
  habit_id: string;
  date: string;
  completed: boolean;
}

export interface HabitScheduleRow {
  habit_id: string;
  starts_on: string;
  weekly_target: number;
}

export interface HabitInitialData {
  user: AuthenticatedUser | null;
  habits: HabitDto[];
  completions: CompletionRow[];
  schedules: HabitScheduleRow[];
}

export interface SuccessResult {
  success: true;
}

export interface PlannerTask {
  id: string;
  userId: string;
  title: string;
  date: string;
  startTime: string | null;
  durationMinutes: number | null;
  priority: PlannerPriority;
  status: PlannerStatus;
  notes: string | null;
  position: number;
  createdAt: string;
  updatedAt: string;
}

export interface PlannerTasksResult {
  tasks: PlannerTask[];
}

export interface PlannerTaskResult {
  task: PlannerTask;
}

export interface PlannerTaskPatch {
  id: string;
  durationMinutes?: number | null;
  status?: PlannerStatus;
}

export type FocusSessionStatus = 'running' | 'paused' | 'completed';
export type PomodoroPhase = 'focus' | 'short_break' | 'long_break';

export interface FocusSession {
  id: string;
  userId: string;
  taskId: string;
  taskTitle: string;
  taskDate: string;
  taskStatus: PlannerStatus;
  status: FocusSessionStatus;
  startedAt: string;
  segmentStartedAt: string | null;
  endedAt: string | null;
  accumulatedSeconds: number;
  reportedSeconds: number;
  pomodoroEnabled: boolean;
  pomodoroPhase: PomodoroPhase | null;
  pomodoroPhaseEndsAt: string | null;
  pomodoroRemainingSeconds: number | null;
  pomodoroFocusMinutes: number;
  pomodoroShortBreakMinutes: number;
  pomodoroLongBreakMinutes: number;
  pomodoroCompletedCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface FocusMutationResult {
  session: FocusSession;
  taskUpdates: PlannerTaskPatch[];
}

export interface FocusActiveResult {
  session: FocusSession | null;
}

export interface HabitSummary {
  id: string;
  name: string;
  goal: string;
  category: string;
}

export interface HabitMilestone {
  id: string;
  habitId: string;
  title: string;
  status: MilestoneStatus;
  startDate: string | null;
  targetDate: string | null;
  details: string;
  resources: string;
  order: number;
}

export interface MilestoneListResult {
  habit: HabitSummary | null;
  milestones: HabitMilestone[];
}

export type MilestoneResult = { success: true; milestone: HabitMilestone };

export interface WorkGoalSettings {
  dailyTargetMinutes: number;
  workdaysPerWeek: number;
}

export type WorkGoalSettingsResult = {
  success: true;
  settings: WorkGoalSettings;
};

export interface ProfileSettings {
  name: string;
  timezone: string | null;
}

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
