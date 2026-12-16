import {
  CalendarDays,
  ListTodo,
  BarChart3,
} from "lucide-react";

const FEATURES = [
  {
    icon: CalendarDays,
    title: "See your habits take shape",
    body: "Check off a habit in one click, set a weekly target, and see your consistency build across the calendar. Notes and milestones keep the reason behind each habit close by.",
    visual: "calendar",
  },
  {
    icon: ListTodo,
    title: "Give the day a workable shape",
    body: "Keep planned tasks in a simple daily list. Start a timer from any task, then use a count-up session or a 25/5 or 50/10 Pomodoro cycle.",
    visual: "planner",
  },
  {
    icon: BarChart3,
    title: "Know what is working",
    body: "Review completion, streaks, focus time, and your year at a glance. Personal targets and dated milestones help turn that picture into a next step.",
    visual: "analytics",
  },
] as const;

const STEPS = [
  { n: "01", title: "Add your habits", body: "Pick small daily actions, tag them by category, set a goal." },
  { n: "02", title: "Tick the day", body: "One click on the calendar logs today. Notes stay attached to each habit." },
  { n: "03", title: "Watch it stack", body: "Streaks, scores and your yearly heatmap grow with every filled cell." },
];

const BAR_HEIGHTS = ["32%", "46%", "38%", "58%", "50%", "72%", "64%", "84%"];

function FeatureVisual({
  kind,
}: {
  kind: "calendar" | "planner" | "analytics";
}) {
  if (kind === "calendar") {
    const activity = [
      0, 1, 0, 1, 1, 0, 1, 0, 0, 1, 1, 0, 1, 1, 0, 1, 0, 1, 0, 1, 1, 0,
      1, 0, 1, 1, 0, 1,
    ];

    return (
      <div
        aria-hidden
        className="grid size-full grid-cols-7 grid-rows-4 place-content-center gap-2 px-5 sm:gap-2.5"
      >
        {activity.map((filled, i) => (
          <span
            key={i}
            className={`aspect-square w-full max-w-7 rounded-[5px] ${
              filled
                ? "bg-[#246b58] dark:bg-[#5aab87]"
                : "bg-[#e2eae6] dark:bg-[#30443c]"
            }`}
          />
        ))}
      </div>
    );
  }
  if (kind === "planner") {
    return (
      <div aria-hidden className="flex h-full items-center justify-center px-4">
        <div className="flex w-full max-w-56 items-center justify-between rounded-md border bg-background px-2.5 py-1.5 text-xs">
          <span className="flex items-center gap-1.5 text-foreground">
            <span className="inline-block size-2 rounded-[3px] bg-[#246b58]" />
            Deep work
          </span>
          <span className="rounded-full bg-[#246b58] px-2 py-0.5 font-medium text-white">
            Done
          </span>
        </div>
      </div>
    );
  }
  return (
    <div
      aria-hidden
      className="flex h-full items-end justify-center gap-1.5 px-6 pb-4"
    >
      {BAR_HEIGHTS.map((h, i) => (
        <span
          key={i}
          className="w-3 rounded-t-[3px] bg-[#246b58] dark:bg-[#5aab87]"
          style={{ height: h }}
        />
      ))}
    </div>
  );
}

export function LandingFeatures() {
  return (
    <section id="features" className="scroll-mt-20 py-14 sm:py-20">
      <div className="max-w-2xl">
        <p className="text-sm font-semibold text-[#246b58] dark:text-[#83c4a8]">
          Built around real days
        </p>
        <h2 className="mt-3 text-3xl font-semibold leading-tight tracking-[-0.035em] sm:text-4xl">
          A simple loop: show up, focus, reflect.
        </h2>
        <p className="mt-4 max-w-xl leading-7 text-[#52645d] dark:text-[#b6c8c0]">
          Keep the small commitments and the bigger picture together, without
          turning your day into another project to manage.
        </p>
      </div>

      <div className="mt-10 grid gap-4 lg:grid-cols-3">
        {FEATURES.map((feature) => {
          const Icon = feature.icon;
          return (
            <article
              key={feature.title}
              className="flex min-h-[22rem] flex-col border-t-2 border-[#b8cec3] pt-5 dark:border-[#456555]"
            >
              <span className="inline-flex size-10 items-center justify-center rounded-full bg-[#e2eee8] text-[#246b58] dark:bg-[#263a32] dark:text-[#83c4a8]">
                <Icon className="size-5" aria-hidden="true" />
              </span>
              <h3 className="mt-5 text-xl font-semibold tracking-tight">
                {feature.title}
              </h3>
              <p className="mt-2 max-w-sm text-sm leading-6 text-[#52645d] dark:text-[#b6c8c0]">
                {feature.body}
              </p>
              <div className="mt-auto flex h-28 items-center justify-center pt-5">
                <FeatureVisual kind={feature.visual} />
              </div>
            </article>
          );
        })}
      </div>

      <div
        id="how-it-works"
        className="mt-16 scroll-mt-20 border-t border-[#dce6e1] pt-8 dark:border-[#2b3d38] sm:mt-20"
      >
        <h3 className="text-xl font-semibold tracking-tight">
          Start with one good day
        </h3>
        <div className="mt-6 grid gap-7 sm:grid-cols-3">
          {STEPS.map((step) => (
            <div key={step.n}>
              <span className="text-sm font-semibold tabular-nums text-[#246b58] dark:text-[#83c4a8]">
                {step.n}
              </span>
              <h4 className="mt-2 font-semibold tracking-tight">{step.title}</h4>
              <p className="mt-2 text-sm leading-6 text-[#52645d] dark:text-[#b6c8c0]">
                {step.body}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
