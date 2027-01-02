# The Story Behind DayStackUp

DayStackUp started with a personal problem, not a business idea.

For a long time, I struggled to maintain discipline and consistency in everyday life. I had goals, but I did not have a reliable system for turning those goals into daily actions. My routine was inconsistent, time management was poor, and I often started a goal with enthusiasm only to stop after a few days.

I might decide to start running or work on another goal, follow the routine for a short time, and then gradually stop. The problem was not necessarily a lack of ideas or motivation. I was missing a practical way to plan my days, follow through, and understand whether I was making progress.

The biggest issue was that I had no clear picture of my own progress. I could not easily answer:

- What did I complete today?
- What did I miss?
- Am I becoming more consistent?
- How far have I progressed toward a goal?
- What should I focus on next?

Without that visibility, everything felt uncertain. I needed more than a to-do list. I needed a personal system that connected long-term goals with daily habits and made progress visible.

## Looking for a solution

I tried existing productivity and habit-tracking applications, including Notion. Notion was flexible and useful for organizing information, but it required maintaining a system around the experience I wanted. I wanted to open one tool, see what mattered that day, record completed habits and tasks, use focused work time, and review the result.

Rather than adapting tools that did not fully match that workflow, I decided to build one for myself. That decision became DayStackUp.

## The first version: making consistency visible

I deliberately kept the first version small. It was a habit-tracking tool with two essential capabilities:

1. A calendar for viewing habits and marking each day as completed.
2. Simple analytics for seeing activity and completion history.

The first goal was not to build a complete productivity platform. It was to make daily actions visible and create a simple feedback loop.

I began using the tool every day. Instead of relying on memory or vague feelings about productivity, I could look at an actual record. That made me more aware of my behavior and more intentional about completing habits. Seeing missed days also helped me recognize patterns instead of repeatedly starting over without understanding what had happened.

The first version proved an important point: a simple tool that I use every day is more valuable than a complicated system that I eventually abandon.

## From habit tracking to daily execution

Tracking habits alone did not solve every problem. I needed to decide how to organize the rest of my day, estimate time for individual tasks, review planned and actual work, and maintain momentum through distractions.

That need led to the Daily Planner. It expanded DayStackUp from a habit calendar into a daily execution system:

- Tasks are assigned to concrete dates.
- Tasks have start times, priorities, notes, durations, statuses, optional Deep Work tags, and optional links to a habit.
- The interface supports planned, in-progress, and done states.
- A Saturday-to-Friday week strip provides a short-term overview.
- Tasks can be edited, moved between days, deleted, reordered, and reviewed, with move/delete protections once time is logged or a focus session is open.
- A task-linked focus timer records real work time.
- Marking a habit-linked task done automatically completes that habit for the task's date without overwriting manual check-ins, and analytics reports how much logged time was Deep Work.

The focus timer can run as a count-up timer or use Classic or Long-focus Pomodoro presets. Pressing Focus on a Deep Work task opens the Pomodoro preset dialog first, while normal tasks start with count-up focus. The timer stays available across pages, preserves time and phase state across reloads, syncs completed work back to the task and analytics, and can show a desktop notification and play an optional chime when a focus phase ends. A one-time in-app dialog asks for browser notification permission, keeping browser permission separate from the app preferences.

This was an important product decision: features were not added to copy other productivity apps. They were added when regular use exposed a real gap in my workflow.

## Growing the product around real needs

DayStackUp continues to evolve through a direct cycle:

**Use the product → notice friction → identify a real need → design a focused feature → build it → use it again.**

### Habit management and context

As the number of habits grew, names alone were not enough. Each habit can have a category, written goal, notes, and a weekly target of 1–7 days. Changes to a weekly target are effective-dated from the start of the current Saturday-to-Friday week, while earlier weeks preserve their historical targets. Habits can also be archived and restored: archiving stops active tracking from that week onward without deleting history, and restoring brings the habit back with its past completions, schedules, notes, milestones, and planner links intact.

### Milestones

Some habits represent larger goals that cannot be completed in one step. Milestones break a habit into smaller pieces with start dates, target dates, details, resources, statuses, and custom ordering.

### Analytics

Basic completion counts were useful initially, but they did not explain progress over longer periods. The analytics dashboard now includes week, month, and year views; completion rates; achievement levels; consistency; active habits; streaks; daily scores; per-habit completion; monthly completion; time worked; habit stability; and a yearly activity heatmap.

These calculations are target-aware. A habit that appears midway through a range contributes only dates after its creation, and completion rates replay historical weekly targets instead of applying the current target everywhere.

### Focus and time management

The planner needed to distinguish planning from actual work. The focus timer and task durations provide a record of time spent, while task status remains a separate concept. This lets analytics compare planned work, task completion, and actual tracked time.

### Settings and guided use

The settings page combines account management and preferences. Users can set a profile name, upload or remove an avatar, choose a timezone, change their email through confirmation, and update their password. Work goals store a daily hours target and the number of qualifying days required each week, and the analytics dashboard uses those goals in time-worked summaries. Pomodoro desktop notification and completion-sound preferences are controlled separately in Settings, with browser permission kept separate from the app preferences and stored in the browser.

The home experience also includes a dismissible getting-started checklist, a what's-new banner, and an account-menu guide so new users can understand the core workflow.

### A reliable data foundation

As the product grew beyond a quick personal prototype, it became a relational application with separate records for habits, completions, effective-dated schedules, planner tasks, focus sessions, milestones, user settings, and profile avatars.

Account support and per-user isolation are built into the application, even though I am currently the primary user. That provides a foundation for future multi-user use.

## Product decisions and why they were made

| Decision | Reason |
|---|---|
| Start with a minimal habit calendar | Validate the daily tracking loop before expanding the product |
| Keep a calendar-based habit view | Make consistency and missed days visible across time |
| Add a daily planner | Connect habits with the tasks and time of each day |
| Add task-linked focus timers | Measure actual work instead of treating all planned tasks as equal |
| Add Pomodoro modes | Support structured focus sessions without replacing the count-up timer |
| Add Deep Work tags and linked habits | Distinguish focused work, connect daily tasks to habits, and keep manual check-ins authoritative |
| Archive and restore habits instead of deleting | Stop active tracking without losing historical progress |
| Add account and notification settings | Let users manage profile, security, and Pomodoro alerts directly |
| Add milestones | Break larger goals into manageable steps |
| Build target-aware analytics | Understand progress across different time periods and changing schedules |
| Add categories, goals, and notes | Give habits context and make them easier to manage |
| Use optimistic interactions | Make routine tracking feel immediate while retaining rollback and error feedback |
| Support dark and light themes | Make the application comfortable throughout the day |
| Build responsive interfaces | Keep the workflow accessible across screen sizes |
| Design for per-user data isolation | Establish a safe foundation for account-based use |

## Technical decisions and current stack

The technology choices support an interactive interface, relational data, authentication, date-based analytics, charts, focus timers, and drag-and-drop interactions.

| Layer | Current technology | Why it is used |
|---|---|---|
| Framework | Next.js 16 App Router + NestJS 12 | UI routing/server rendering plus authenticated API endpoints |
| UI | React 19 | Component-based interactive interface |
| Language | TypeScript | Type safety across application code |
| Database | PostgreSQL / Supabase Postgres | Relational storage for habits, completions, tasks, sessions, and milestones |
| Authentication | Supabase Auth | Email/password authentication and session management; access tokens verified by the API |
| Data access | Prisma Client with `@prisma/adapter-pg` | Typed database access and relational queries in the NestJS API |
| API contract | Zod + Swagger | Validated DTOs and discoverable endpoint documentation |
| State management | Zustand + TanStack Query | Optimistic UI state/rollback and component server-state mutations |
| Styling | Tailwind CSS v4 | Responsive utility-first styling |
| Components | shadcn/ui and Radix UI | Accessible, reusable interface components |
| Charts | Recharts | Analytics and progress visualizations |
| Drag and drop | dnd-kit | Reordering habits and milestones |
| Dates | date-fns | Calendar operations and date calculations |

### Architecture decisions

- Supabase was chosen to accelerate backend setup with managed PostgreSQL, authentication, session handling, and a production-ready database platform.
- Prisma is used as the application and database tooling layer. Its typed client, schema, migrations, and adapter make database access consistent while providing flexibility across local development and deployed environments.
- The project supports different database connections between environments: local development can use a local PostgreSQL database, while production uses the Supabase-hosted Postgres database. Supabase Auth remains responsible for identity and sessions in both environments.
- Prisma is the schema and migration source of truth. Database structure and migration history are maintained through `prisma/schema.prisma` and `prisma/migrations/`, allowing the same application model to move consistently from development to production.
- Supabase handles authentication and Postgres hosting. Supabase Auth identifies users and manages sessions; the NestJS API verifies each access token and owns application data access through Prisma with the `@prisma/adapter-pg` driver adapter.
- Mutations go through the centralized web API client to guarded NestJS endpoints. Zustand stores keep optimistic feedback and rollback, while TanStack Query owns component mutations.
- Every runtime data query is explicitly scoped by the authenticated user's ID. Row Level Security remains enabled as defense-in-depth.
- Browser-local preferences such as Pomodoro notification settings stay out of the API and database, where they would have no server owner, permission history, or delivery records.
- Habit schedules replay effective-dated weekly targets. Shared progress helpers keep the home dashboard, calendar, and analytics consistent.
- Interactive check-ins and focus state use optimistic or persisted state with rollback or synchronization when server operations fail.
- Analytics use stored activity rather than ad hoc client-only calculations.

## Problems encountered and how the product addresses them

### 1. Existing tools did not match the workflow

**Problem:** General-purpose tools gave me flexibility, but they did not provide a focused loop for habits, planning, focused work, and review.

**Response:** I built a purpose-specific system and expanded it only when regular use exposed a real need.

### 2. Tracking habits did not provide enough control over the day

**Problem:** A habit checklist showed what I wanted to do, but not how to organize the rest of the day or record actual work.

**Response:** I introduced the Daily Planner, focus timer, task durations, priorities, statuses, notes, weekly navigation, Deep Work tags, and habit links that keep manual check-ins authoritative.

### 3. Large goals were difficult to manage

**Problem:** A broad goal needed smaller steps, target dates, and supporting resources.

**Response:** I added habit milestones with editable details, dates, statuses, and ordering.

### 4. Simple completion counts did not explain progress

**Problem:** A list of completed days did not show historical targets, trends, streaks, consistency, or patterns across work time.

**Response:** I added target-aware analytics, shared progress calculations, streak and stability views, work-time and Deep Work summaries, and a yearly heatmap.

### 5. Interactive updates needed reliable failure handling

**Problem:** Immediate interactions should feel fast, but a failed server request must not leave the interface showing data that was never saved.

**Response:** The application uses optimistic updates with rollback or refresh where appropriate and communicates success or failure clearly.

### 6. Multiple users require strict data boundaries

**Problem:** One user's habits, completions, planner tasks, focus sessions, milestones, and settings must remain isolated from every other user.

**Response:** Supabase Auth manages sessions, runtime Prisma queries explicitly filter by the authenticated user's ID, and Postgres RLS provides defense-in-depth.

### 7. The data model needed to evolve safely

**Problem:** As features were added, the application needed consistent schema changes and correct relationships between habits, schedules, tasks, focus sessions, and milestones.

**Response:** Prisma schema and migrations became the source of truth, with foreign keys, indexes, uniqueness rules, partial indexes, and database constraints maintained in the migration history.

## The development philosophy

One of the most important lessons from building DayStackUp is that a product does not need to begin with a large roadmap.

The first version solved one problem. Daily use revealed another. The next feature addressed that problem. Over time, a small habit calendar became a broader personal productivity system.

I am both the owner and the primary user of DayStackUp. That gives me a direct feedback loop: I experience the workflow, identify where it breaks down, decide what would make it better, and implement and test that improvement in my own routine.

I do not want to add complexity just to make the feature list longer. Each feature should have a clear purpose in helping me plan, act, measure, or learn.

## What DayStackUp means to me

DayStackUp is more than a software project or a portfolio entry. It is a tool I created because I needed to change the way I managed my life.

Before building it, I depended heavily on motivation, memory, and uncertain plans. Now I have a place to define habits, plan tasks, record daily actions, run focused work sessions, break goals into milestones, and review progress.

The application has helped me become more intentional and consistent. It has not made every day perfect, and it does not remove the effort required to build good habits. It gives me structure, visibility, and a way to recover when I fall behind.

The most meaningful result is that I am no longer building a routine based only on what I hope to do. I can see what I planned, what I actually completed, how I used my time, and what needs attention next.

## Where the project can go next

DayStackUp is still evolving. Future work should come from real usage and validated needs rather than assumptions. Potential directions include:

- Deeper connection between milestones, habits, and daily tasks.
- Better planning-versus-actual analysis.
- More flexible scheduling patterns for habits.
- Further improvements to mobile usability and quick daily interactions.
- Additional personal preferences in the extensible settings model.
- Import, export, or sharing experiences if they prove useful.
- A considered account and pricing model if the product is opened to a broader audience.

These are future directions, not claims that they are already implemented.

## Closing

I started DayStackUp because I wanted to become more disciplined, manage my time better, and stop losing momentum after starting something new.

I first built a simple habit calendar for myself. Then, through daily use, I discovered what was missing and gradually turned it into a system for habits, planning, focused work, milestones, and analytics.

That is still how I want to build it: start with a real problem, create the smallest useful solution, use it in real life, learn from the experience, and improve it.

**DayStackUp is a personal productivity system shaped by the life it was built to improve.**
