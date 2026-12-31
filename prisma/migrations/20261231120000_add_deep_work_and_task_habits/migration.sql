ALTER TABLE "daily_planner_tasks"
  ADD COLUMN "is_deep_work" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "habit_id" UUID;

ALTER TABLE "daily_planner_tasks"
  ADD CONSTRAINT "daily_planner_tasks_habit_id_fkey"
  FOREIGN KEY ("habit_id") REFERENCES "habits"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

CREATE INDEX "idx_daily_planner_tasks_habit_id" ON "daily_planner_tasks"("habit_id");

ALTER TABLE "completions"
  ADD COLUMN "source" TEXT NOT NULL DEFAULT 'manual';

ALTER TABLE "completions"
  ADD CONSTRAINT "completions_source_check"
  CHECK ("source" IN ('manual', 'task'));
