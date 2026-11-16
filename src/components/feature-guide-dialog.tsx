"use client";

import Link from "next/link";
import {
  ArrowRight,
  BarChart3,
  CalendarDays,
  ClipboardList,
  Home,
  ListTodo,
  Settings,
  Timer,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

const FEATURES = [
  {
    href: "/",
    title: "Home",
    body: "Weekly progress and today's habit check-ins.",
    icon: Home,
  },
  {
    href: "/calendar",
    title: "Calendar",
    body: "Tick habits, add notes, and set weekly targets.",
    icon: CalendarDays,
  },
  {
    href: "/planner",
    title: "Planner",
    body: "Plan tasks, move them between days, and track actual time.",
    icon: ListTodo,
  },
  {
    href: "/planner",
    title: "Focus timer & Pomodoro",
    body: "Start a count-up timer, or choose 25/5 or 50/10 Pomodoro cycles.",
    icon: Timer,
  },
  {
    href: "/habits",
    title: "Milestones",
    body: "Break a habit goal into dated, trackable steps.",
    icon: ClipboardList,
  },
  {
    href: "/analytics",
    title: "Analytics",
    body: "Review completion, streaks, time worked, and yearly progress.",
    icon: BarChart3,
  },
  {
    href: "/settings",
    title: "Settings",
    body: "Work goals live here now, with more preferences on the way.",
    icon: Settings,
  },
];

export function FeatureGuideDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] w-[calc(100vw-2rem)] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>How DayStackUp works</DialogTitle>
          <DialogDescription>
            A quick tour of the main areas and where to find each feature.
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-2 sm:grid-cols-2">
          {FEATURES.map(({ href, title, body, icon: Icon }) => (
            <Link
              key={title}
              href={href}
              onClick={() => onOpenChange(false)}
              className="group flex items-start gap-3 rounded-xl border bg-card px-3 py-3 transition-colors hover:bg-accent"
            >
              <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <Icon className="size-4" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold leading-tight">
                  {title}
                </span>
                <span className="mt-0.5 block text-xs leading-relaxed text-muted-foreground">
                  {body}
                </span>
              </span>
              <ArrowRight className="mt-1 size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
            </Link>
          ))}
        </div>

        <DialogFooter>
          <Button onClick={() => onOpenChange(false)}>Got it</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
