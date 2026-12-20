import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getSafeReturnPath } from "@/lib/auth-redirect";
import { createClient } from "@/lib/supabase/server";
import { LocalBootstrapRetry } from "./retry";

export const metadata: Metadata = {
  title: "Finish account setup | DayStackUp",
};

interface LocalBootstrapPageProps {
  searchParams: Promise<{ next?: string | string[] }>;
}

export default async function LocalBootstrapPage({
  searchParams,
}: LocalBootstrapPageProps) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login?error=google");
  }

  const params = await searchParams;
  const nextPath = getSafeReturnPath(
    typeof params.next === "string" ? params.next : null,
  );

  return <LocalBootstrapRetry nextPath={nextPath} />;
}
