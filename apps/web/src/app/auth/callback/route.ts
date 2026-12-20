import { createApiClient } from "@/lib/api/client";
import {
  getAuthPagePath,
  getSafeReturnPath,
} from "@/lib/auth-redirect";
import { createClient } from "@/lib/supabase/server";
import { NextResponse, type NextRequest } from "next/server";

function redirectToAuthPage(request: NextRequest, from: string | null) {
  const destination = new URL(getAuthPagePath(from), request.url);
  destination.searchParams.set("error", "google");
  return NextResponse.redirect(destination);
}

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const returnPath = getSafeReturnPath(params.get("next"));
  const from = params.get("from");

  if (params.has("error") || params.has("error_description")) {
    return redirectToAuthPage(request, from);
  }

  const code = params.get("code");
  if (!code) {
    return redirectToAuthPage(request, from);
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.exchangeCodeForSession(code);

  if (error || !data.session) {
    console.error("Google sign in callback could not establish a session.");
    return redirectToAuthPage(request, from);
  }

  const apiOrigin = (process.env.API_BASE_URL ?? "http://localhost:3001").replace(
    /\/$/,
    "",
  );
  const authenticatedApi = createApiClient({
    baseUrl: `${apiOrigin}/api`,
    getToken: () => data.session.access_token,
  });

  try {
    await authenticatedApi.auth.localBootstrap();
  } catch {
    console.error("Google sign in local user bootstrap failed.");
    const retryUrl = new URL("/auth/local-bootstrap", request.url);
    retryUrl.searchParams.set("next", returnPath);
    return NextResponse.redirect(retryUrl);
  }

  return NextResponse.redirect(new URL(returnPath, request.url));
}
