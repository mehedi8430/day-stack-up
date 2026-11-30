import Link from "next/link";
import {
  BarChart3,
  CalendarDays,
  ClipboardList,
  ListTodo,
  Settings,
} from "lucide-react";

const actions = [
  {
    href: "/calendar",
    label: "Calendar",
    description: "Habits by day",
    icon: CalendarDays,
  },
  {
    href: "/planner",
    label: "Planner",
    description: "Tasks + Pomodoro timer",
    icon: ListTodo,
  },
  {
    href: "/habits",
    label: "Milestones",
    description: "Goals and next steps",
    icon: ClipboardList,
  },
  {
    href: "/analytics",
    label: "Analytics",
    description: "Progress + time worked",
    icon: BarChart3,
  },
  {
    href: "/settings",
    label: "Settings",
    description: "Personal preferences and goals",
    icon: Settings,
  },
];

export function QuickLinks() {
  return (
    <nav
      aria-label="Quick links"
      className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-5"
    >
      {actions.map(({ href, label, description, icon: Icon }) => (
        <Link
          key={label}
          href={href}
          className="flex min-h-20 items-center gap-3 rounded-2xl border bg-card px-4 py-3 shadow-sm transition-colors hover:bg-accent"
        >
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <Icon className="size-5" />
          </span>
          <span className="min-w-0">
            <span className="block text-sm font-semibold leading-tight">
              {label}
            </span>
            <span className="mt-0.5 block text-xs leading-snug text-muted-foreground">
              {description}
            </span>
          </span>
        </Link>
      ))}
    </nav>
  );
}
