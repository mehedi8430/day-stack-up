import "server-only";

import { createClient } from "@/lib/supabase/server";
import { createApiClient } from "./client";

const baseUrl = (process.env.API_BASE_URL ?? "http://localhost:3001").replace(
  /\/$/,
  "",
);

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
