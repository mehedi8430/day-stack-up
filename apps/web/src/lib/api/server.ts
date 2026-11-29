import "server-only";

import { createClient } from "@/lib/supabase/server";
import { createApiClient } from "./client";

const baseUrl = (process.env.API_BASE_URL ?? "http://localhost:3001").replace(
  /\/$/,
  "",
);

/**
 * API client for server code. Calls the API origin directly and uses the
 * current server Supabase session for authentication.
 */
export const serverApi = createApiClient({
  baseUrl: `${baseUrl}/api`,
  async getToken() {
    const supabase = await createClient();
    const {
      data: { session },
    } = await supabase.auth.getSession();
    return session?.access_token ?? null;
  },
});
