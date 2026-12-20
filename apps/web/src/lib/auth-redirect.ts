export type AuthPage = "login" | "signup";

const LOCAL_ORIGIN = "https://daystackup.local";

export function getSafeReturnPath(value: string | null | undefined): string {
  if (!value?.startsWith("/") || value.startsWith("//")) {
    return "/";
  }

  try {
    const url = new URL(value, LOCAL_ORIGIN);
    if (url.origin !== LOCAL_ORIGIN) {
      return "/";
    }

    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return "/";
  }
}

export function getAuthPagePath(value: string | null): `/${AuthPage}` {
  return value === "signup" ? "/signup" : "/login";
}

export function getGoogleAuthErrorMessage(value: string | null): string | null {
  return value === "google"
    ? "Google sign in did not complete. Please try again or use email and password."
    : null;
}

export function getGoogleCallbackUrl(
  origin: string,
  authPage: AuthPage,
  returnPath: string | null,
): string {
  const callbackUrl = new URL("/auth/callback", origin);
  callbackUrl.searchParams.set("from", authPage);
  callbackUrl.searchParams.set("next", getSafeReturnPath(returnPath));
  return callbackUrl.toString();
}
