import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { getSafeReturnPath } from "@/lib/auth-redirect";

export async function proxy(request: NextRequest) {
  console.log('PROXY RAN:', request.nextUrl.pathname);

  const response = NextResponse.next();

  const url = (process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").replace(/\/$/, "");
  const supabase = createServerClient(
    url,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options)
          );
        },
      },
    }
  );

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const isAuthPage =
    request.nextUrl.pathname === "/login" ||
    request.nextUrl.pathname === "/signup";

  const isProtectedPage =
    request.nextUrl.pathname === "/calendar" ||
    request.nextUrl.pathname === "/analytics" ||
    request.nextUrl.pathname === "/settings" ||
    request.nextUrl.pathname === "/content" ||
    request.nextUrl.pathname.startsWith("/content/") ||
    request.nextUrl.pathname === "/habits" ||
    request.nextUrl.pathname.startsWith("/habits/");

  if (isProtectedPage && !user) {
    const loginUrl = new URL("/login", request.url);
    const returnPath = `${request.nextUrl.pathname}${request.nextUrl.search}`;
    loginUrl.searchParams.set("next", getSafeReturnPath(returnPath));
    return NextResponse.redirect(loginUrl);
  }

  if (isAuthPage && user) {
    return NextResponse.redirect(new URL("/", request.url));
  }

  return response;
}

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico).*)"],
};
