import type { Metadata } from "next";
import { serverApi } from "@/lib/api/server";
import { createClient } from "@/lib/supabase/server";
import { HomeDashboard } from "@/app/_components/home-dashboard";
import { LandingNav } from "./landing/_components/landing-nav";
import { LandingHero } from "./landing/_components/landing-hero";
import { LandingFeatures } from "./landing/_components/landing-features";
import { LandingClose } from "./landing/_components/landing-close";

export const metadata: Metadata = {
  title: "DayStackUp — Small habits, made visible",
  description:
    "Build a steady habit rhythm, plan your day, and focus on one task at a time. See your progress take shape with DayStackUp.",
  openGraph: {
    title: "DayStackUp — Small habits, made visible",
    description:
      "Build a steady habit rhythm, plan your day, and focus on one task at a time.",
    type: "website",
  },
};

export default async function LandingPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (user) {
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

  return (
    <div
      className="min-h-screen bg-[#f4f7f6] text-[#20312f] dark:bg-[#101c1a] dark:text-[#e8f1ed]"
      style={{ marginInline: "calc(50% - 50vw)" }}
    >
      <LandingNav isAuthed={false} />
      <main className="mx-auto w-full max-w-[80rem] px-4 sm:px-6 lg:px-8">
        <LandingHero isAuthed={false} />
        <LandingFeatures />
        <LandingClose isAuthed={false} />
      </main>
    </div>
  );
}
