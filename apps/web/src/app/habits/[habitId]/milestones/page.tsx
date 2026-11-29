import { notFound } from "next/navigation";
import { ApiError } from "@/lib/api/client";
import type { MilestoneListResult } from "@/lib/api/contracts";
import { serverApi } from "@/lib/api/server";
import { MilestoneManager } from "@/app/habits/[habitId]/milestones/_components/milestone-manager";

export default async function HabitMilestonesPage({
  params,
}: {
  params: Promise<{ habitId: string }>;
}) {
  const { habitId } = await params;

  let data: MilestoneListResult;
  try {
    data = await serverApi.milestones.getForHabit(habitId);
  } catch (error) {
    if (
      error instanceof ApiError &&
      (error.status === 400 || error.status === 404)
    ) {
      notFound();
    }
    throw error;
  }
  if (!data.habit) notFound();

  return (
    <MilestoneManager
      habitId={habitId}
      habitName={data.habit.name}
      initialGoal={data.habit.goal}
      category={data.habit.category}
      initialMilestones={data.milestones}
    />
  );
}
