"use client";

import Link from "next/link";
import {
  ArrowRight,
  CalendarDays,
  ListTodo,
  Settings,
  Timer,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { dismissOnboardingPrompt, useOnboardingPrompt } from "@/lib/onboarding";

const STEPS = [
  {
    href: "/calendar",
    title: "Add your first habit",
    body: "Pick one small daily action.",
    icon: CalendarDays,
  },
  {
    href: "/planner",
    title: "Plan your day",
    body: "Add a task with a time block.",
    icon: ListTodo,
  },
  {
    href: "/planner",
    title: "Start a focus timer",
    body: "Count-up, 25/5, or 50/10 Pomodoro.",
    icon: Timer,
  },
  {
    href: "/settings",
    title: "Set your goals",
    body: "Tune work goals and preferences.",
    icon: Settings,
  },
];

export function GettingStartedChecklist({ userId }: { userId: string | null }) {
  const visible = useOnboardingPrompt(userId, "getting-started");

  const dismiss = () => {
    dismissOnboardingPrompt(userId, "getting-started");
  };

  if (!visible) return null;

  return (
    <section
      aria-labelledby="getting-started-title"
      className="rounded-2xl border bg-gradient-to-br from-primary/5 via-card to-card p-4 shadow-sm sm:p-5"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-primary">
            Getting started
          </p>
          <h2
            id="getting-started-title"
            className="mt-1 text-lg font-bold tracking-tight"
          >
            Make DayStackUp yours
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Four small steps to get the most from your first week.
          </p>
        </div>
        <Button
          variant="ghost"
          size="icon"
          className="size-8 shrink-0"
          onClick={dismiss}
          aria-label="Dismiss getting started checklist"
          title="Dismiss"
        >
          <X className="size-4" />
        </Button>
      </div>

      <div className="mt-4 grid gap-2 sm:grid-cols-2">
        {STEPS.map(({ href, title, body, icon: Icon }) => (
          <Link
            key={title}
            href={href}
            className="group flex items-center gap-3 rounded-xl border bg-background/70 px-3 py-2.5 transition-colors hover:bg-accent"
          >
            <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <Icon className="size-4" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold leading-tight">
                {title}
              </span>
              <span className="mt-0.5 block text-xs leading-snug text-muted-foreground">
                {body}
              </span>
            </span>
            <ArrowRight className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
          </Link>
        ))}
      </div>
    </section>
  );
}
