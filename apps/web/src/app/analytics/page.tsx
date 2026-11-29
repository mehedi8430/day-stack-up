import { Analytics } from "@/app/analytics/_components/analytics";
import { serverApi } from "@/lib/api/server";

export default async function AnalyticsPage() {
  const year = new Date().getFullYear();
  const overview = await serverApi.analytics.getOverview(
    `${year}-01-01`,
    `${year}-12-31`,
  );

  return (
    <div className="p-4 sm:p-8">
      <Analytics
        initialHabits={overview.habits}
        initialCompletions={overview.completions}
        initialSchedules={overview.schedules}
        initialPlannerTasks={overview.plannerTasks}
        workGoals={overview.workGoals}
      />
    </div>
  );
}
