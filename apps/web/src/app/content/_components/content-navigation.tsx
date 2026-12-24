"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

const CONTENT_TABS = [
  { href: "/content", label: "Overview" },
  { href: "/content/ideas", label: "Ideas" },
  { href: "/content/board", label: "Board" },
  { href: "/content/calendar", label: "Calendar" },
  { href: "/content/settings", label: "Settings" },
] as const;

export function ContentNavigation() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Content workspace"
      className="border-b bg-background lg:fixed lg:bottom-0 lg:left-0 lg:top-14 lg:z-30 lg:w-56 lg:overflow-y-auto lg:border-b-0 lg:border-r"
    >
      <div className="mx-auto overflow-x-auto px-4 sm:px-6 lg:overflow-visible lg:px-0 lg:py-6">
        <ul className="flex min-w-max gap-1 lg:min-w-0 lg:flex-col lg:gap-0.5 lg:px-3">
          {CONTENT_TABS.map((tab) => {
            const active =
              tab.href === "/content"
                ? pathname === "/content"
                : pathname === tab.href ||
                  pathname.startsWith(`${tab.href}/`) ||
                  (tab.href === "/content/ideas" &&
                    pathname.startsWith("/content/published"));
            return (
              <li key={tab.href}>
                <Link
                  href={tab.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "block whitespace-nowrap border-b-2 px-4 py-3 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring lg:border-b-0 lg:border-l-2 lg:px-3 lg:py-2",
                    active
                      ? "border-primary text-foreground"
                      : "border-transparent text-muted-foreground hover:text-foreground",
                  )}
                >
                  {tab.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
    </nav>
  );
}
