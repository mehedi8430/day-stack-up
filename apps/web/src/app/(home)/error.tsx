"use client";

import * as React from "react";
import { AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function HomeError({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  React.useEffect(() => {
    console.error("Home dashboard failed to load", error);
  }, [error]);

  return (
    <section
      className="mx-auto flex min-h-[50svh] max-w-2xl items-center justify-center px-4 py-12"
      role="alert"
      aria-labelledby="home-error-title"
    >
      <div className="w-full rounded-2xl border bg-card p-6 text-center shadow-sm sm:p-8">
        <div className="mx-auto grid size-12 place-items-center rounded-full bg-destructive/10 text-destructive">
          <AlertCircle className="size-6" aria-hidden="true" />
        </div>
        <h1
          id="home-error-title"
          className="mt-4 text-xl font-semibold tracking-tight"
        >
          Your dashboard could not load
        </h1>
        <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-muted-foreground">
          The service may be starting up. Try again in a moment to load your
          habits and progress.
        </p>
        <Button className="mt-6" onClick={retry}>
          Try again
        </Button>
      </div>
    </section>
  );
}
