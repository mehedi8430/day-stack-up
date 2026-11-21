"use client";

import { createClient } from "@/lib/supabase/client";
import { createApiClient } from "./client";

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
