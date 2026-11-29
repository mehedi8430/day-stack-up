import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { BackButton } from "@/components/back-button";

export default function NotFound() {
  return (
    <main className="px-5 py-8 sm:px-8 sm:py-10 lg:px-12">
      <BackButton fallbackHref="/habits">Go back</BackButton>
      <div className="mx-auto max-w-xl rounded-2xl border bg-card p-8 text-center shadow-sm sm:p-12">
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-muted-foreground">
          404 · Not found
        </p>
        <h1 className="mt-3 text-2xl font-semibold tracking-tight sm:text-3xl">
          This habit isn&apos;t available
        </h1>
        <p className="mt-3 text-sm text-muted-foreground">
          The link may be incorrect, or the habit may have been removed. Head
          back to your habits list to keep working on your milestones.
        </p>
        <Link
          href="/habits"
          className="mt-6 inline-flex min-h-10 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground"
        >
          View all habits
          <ArrowRight className="size-4" />
        </Link>
      </div>
    </main>
  );
}
