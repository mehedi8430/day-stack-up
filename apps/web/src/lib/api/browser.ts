"use client";

import { createClient } from "@/lib/supabase/client";
import { createApiClient } from "./client";

/**
 * API client for browser code. Uses the same-origin backend proxy and the
 * current browser Supabase session for authentication.
 */
export const browserApi = createApiClient({
  baseUrl: "/backend",
  async getToken() {
    const supabase = createClient();
    const {
      data: { session },
    } = await supabase.auth.getSession();
    return session?.access_token ?? null;
  },
});
