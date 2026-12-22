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
      <main className="mx-auto w-full space-y-6 px-4 py-8 pb-24 sm:px-6 lg:py-10 lg:pl-64 lg:pr-8">
        {children}
      </main>
    </>
  );
}
