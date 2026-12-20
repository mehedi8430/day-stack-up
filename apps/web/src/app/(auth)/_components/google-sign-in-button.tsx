"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { useSearchParams } from "next/navigation";
import {
  getGoogleAuthErrorMessage,
  getGoogleCallbackUrl,
  getSafeReturnPath,
  type AuthPage,
} from "@/lib/auth-redirect";
import { createClient } from "@/lib/supabase/client";

interface GoogleSignInButtonProps {
  authPage: AuthPage;
}

export function GoogleSignInButton({
  authPage,
}: GoogleSignInButtonProps) {
  const searchParams = useSearchParams();
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const callbackError = getGoogleAuthErrorMessage(searchParams.get("error"));

  const handleSignIn = async () => {
    setError(null);
    setLoading(true);

    try {
      const params = new URLSearchParams(window.location.search);
      const returnPath = getSafeReturnPath(params.get("next"));
      const redirectTo = getGoogleCallbackUrl(
        window.location.origin,
        authPage,
        returnPath,
      );
      const supabase = createClient();
      const { error: signInError } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo,
          scopes: "openid email profile",
        },
      });

      if (signInError) {
        setError(
          "Google sign in could not be started. Please try again or use email and password.",
        );
      }
    } catch {
      setError(
        "Google sign in could not be started. Please try again or use email and password.",
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-4">
      <Button
        type="button"
        variant="outline"
        className="w-full"
        disabled={loading}
        aria-busy={loading}
        onClick={handleSignIn}
      >
        {loading ? "Connecting to Google..." : "Continue with Google"}
      </Button>
      {(error ?? callbackError) && (
        <p role="alert" className="text-sm text-destructive">
          {error ?? callbackError}
        </p>
      )}
      <div
        aria-hidden="true"
        className="flex items-center gap-3 text-xs text-muted-foreground"
      >
        <span className="h-px flex-1 bg-border" />
        <span>Or</span>
        <span className="h-px flex-1 bg-border" />
      </div>
    </div>
  );
}
