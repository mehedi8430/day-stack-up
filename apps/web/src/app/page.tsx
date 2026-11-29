import { serverApi } from "@/lib/api/server";
import { HomeDashboard } from "@/app/_components/home-dashboard";

export default async function HomePage() {
  const data = await serverApi.habits.getInitialData();

  return (
    <HomeDashboard
      initialHabits={data.habits}
      initialCompletions={data.completions}
      initialSchedules={data.schedules}
      userId={data.user?.id ?? null}
    />
  );
}
