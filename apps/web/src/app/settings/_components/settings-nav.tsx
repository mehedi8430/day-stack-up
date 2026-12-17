"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { SETTINGS_NAV_GROUPS } from "./settings-sections";

const SECTION_IDS = SETTINGS_NAV_GROUPS.flatMap((group) =>
  group.items.map((item) => item.id),
);

export function SettingsNav() {
  const [activeId, setActiveId] = React.useState<string>(SECTION_IDS[0]);

  React.useEffect(() => {
    const sections = SECTION_IDS.map((id) =>
      document.getElementById(id),
    ).filter((section): section is HTMLElement => section !== null);
    if (sections.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const current = entries
          .filter((entry) => entry.isIntersecting)
          .sort(
            (a, b) => a.boundingClientRect.top - b.boundingClientRect.top,
          )[0];
        if (current) setActiveId(current.target.id);
      },
      { rootMargin: "-96px 0px -55% 0px" },
    );

    sections.forEach((section) => observer.observe(section));
    return () => observer.disconnect();
  }, []);

  return (
    <nav
      aria-label="Settings sections"
      className="lg:sticky lg:top-20 lg:self-start"
    >
      <div className="-mx-4 flex gap-5 overflow-x-auto border-b px-4 pb-px sm:mx-0 sm:px-0 lg:block lg:overflow-visible lg:border-b-0 lg:pb-0">
        {SETTINGS_NAV_GROUPS.map((group) => (
          <div key={group.title} className="lg:mb-6">
            <p className="hidden pb-1 text-xs font-medium text-muted-foreground lg:block">
              {group.title}
            </p>
            <ul className="flex items-center gap-1 lg:block lg:space-y-0.5">
              {group.items.map((item) => {
                const active = item.id === activeId;
                return (
                  <li key={item.id}>
                    <a
                      href={`#${item.id}`}
                      aria-current={active ? "location" : undefined}
                      className={cn(
                        "block whitespace-nowrap border-b-2 px-3 py-2 text-sm transition-colors lg:border-b-0 lg:border-l-2 lg:py-1.5",
                        active
                          ? "border-primary font-medium text-foreground"
                          : "border-transparent text-muted-foreground hover:text-foreground",
                      )}
                    >
                      {item.label}
                    </a>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>
    </nav>
  );
}
