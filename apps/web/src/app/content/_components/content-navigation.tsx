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
      className="border-b bg-background"
    >
      <div className="mx-auto max-w-7xl overflow-x-auto px-4 sm:px-6 lg:px-8">
        <ul className="flex min-w-max gap-1">
          {CONTENT_TABS.map((tab) => {
            const active =
              tab.href === "/content"
                ? pathname === "/content"
                : pathname === tab.href ||
                  pathname.startsWith(`${tab.href}/`);
            return (
              <li key={tab.href}>
                <Link
                  href={tab.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "block border-b-2 px-4 py-3 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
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
