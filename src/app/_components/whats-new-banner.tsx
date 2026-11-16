"use client";

import Link from "next/link";
import { Sparkles, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { dismissOnboardingPrompt, useOnboardingPrompt } from "@/lib/onboarding";

export function WhatsNewBanner({ userId }: { userId: string | null }) {
  const visible = useOnboardingPrompt(userId, "whats-new-focus-timer");

  const dismiss = () => {
    dismissOnboardingPrompt(userId, "whats-new-focus-timer");
  };

  if (!visible) return null;

  return (
    <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-primary/20 bg-primary/5 px-4 py-3">
      <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-primary">
        <Sparkles className="size-3" />
        New
      </span>
      <p className="min-w-0 flex-1 text-sm text-muted-foreground">
        <span className="font-semibold text-foreground">
          Focus timer + Pomodoro
        </span>{" "}
        is live in the planner. Try 25/5 or 50/10 cycles, and find Settings in
        the header.
      </p>
      <Button asChild size="sm" variant="outline">
        <Link href="/planner">Open planner</Link>
      </Button>
      <Button
        variant="ghost"
        size="icon"
        className="size-7 shrink-0"
        onClick={dismiss}
        aria-label="Dismiss what's new"
        title="Dismiss"
      >
        <X className="size-4" />
      </Button>
    </div>
  );
}
