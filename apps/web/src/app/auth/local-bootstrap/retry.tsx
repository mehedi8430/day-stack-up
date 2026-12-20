"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
} from "@/components/ui/card";
import { browserApi } from "@/lib/api/browser";

interface LocalBootstrapRetryProps {
  nextPath: string;
}

export function LocalBootstrapRetry({
  nextPath,
}: LocalBootstrapRetryProps) {
  const router = useRouter();
  const started = React.useRef(false);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState(false);

  const retry = React.useCallback(async () => {
    setLoading(true);
    setError(false);

    try {
      await browserApi.auth.localBootstrap();
      router.replace(nextPath);
      router.refresh();
    } catch {
      setLoading(false);
      setError(true);
    }
  }, [nextPath, router]);

  React.useEffect(() => {
    if (started.current) {
      return;
    }

    started.current = true;
    void retry();
  }, [retry]);

  return (
    <div className="flex min-h-[calc(100vh-4rem)] items-center justify-center p-4">
      <Card className="w-full max-w-sm">
        <CardHeader>
          <h1 className="text-lg font-semibold leading-none tracking-tight">
            Finish setting up your account
          </h1>
          <CardDescription>
            Your Google sign in is active. We are finishing the setup needed to
            open your account.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {loading ? (
            <p role="status" aria-live="polite" className="text-sm text-muted-foreground">
              Finishing setup...
            </p>
          ) : error ? (
            <>
              <p role="alert" className="text-sm text-destructive">
                Setup could not finish. Please try again.
              </p>
              <Button className="w-full" onClick={retry} disabled={loading}>
                Try again
              </Button>
            </>
          ) : null}
        </CardContent>
      </Card>
    </div>
  );
}
