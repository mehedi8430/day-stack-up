import type { ReactNode } from "react";
import { requireUser } from "@/lib/auth";
import { ContentNavigation } from "./_components/content-navigation";

export default async function ContentLayout({
  children,
}: {
  children: ReactNode;
}) {
  await requireUser();

  return (
    <>
      <ContentNavigation />
      <main className="mx-auto w-full max-w-7xl space-y-6 px-4 py-8 pb-24 sm:px-6 lg:px-8 lg:py-10">
        {children}
      </main>
    </>
  );
}
