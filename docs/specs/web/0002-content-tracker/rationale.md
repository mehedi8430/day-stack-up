# 0002 · Generic content tracker rationale

## Context

The LinkedIn Content Studio strategy focuses on useful evidence from real work. It describes capturing ideas, selecting a small weekly set, drafting, reviewing accuracy and evidence, publishing, and reflecting on results about a week later. Its pillars and audience are tailored to an engineering job search, but the workflow can also serve other channels and topics.

DayStackUp already has a private authenticated web app, a NestJS API, PostgreSQL through Prisma, and account scoped data access. This feature needs connected records for shared ideas, channel versions, goals, and results. The tracker should not turn into a publishing integration or make reach its measure of success.

The first Content slice provides an idea inbox. The next screens must make reusable settings easy to manage and give long drafts enough space for focused editing. The existing account settings already provide a responsive section navigation pattern. Drafts can reach 50,000 characters, and expected revisions must prevent a stale browser view from overwriting newer work.

## Options considered

### Option 1: Keep the tracker in a single settings document

Store ideas and their channel drafts inside a JSON settings value, using the existing user settings table. (basis: `AGENTS.md`, which documents the current user settings pattern.)

**Pros**:

* Small initial schema change and little new relational structure.
* Reuses an existing settings API and storage pattern.

**Cons**:

* Search, cursor pagination, ownership checks, relationships, and concurrent updates become harder to validate.
* A single large document makes independent version updates and historical goal queries awkward.

### Option 2: Build a private relational feature in the existing application

Add content models to Prisma, expose account scoped API routes, and build the tracker in the existing web app. (basis: `AGENTS.md` and `apps/api/AGENTS.md`, which require API owned data access and account scoped Prisma queries.)

**Pros**:

* Matches the relationships, per version workflow, reporting, and pagination needs.
* Reuses authentication, database, API validation, and user isolation conventions.

**Cons**:

* Requires a migration and more tables, DTOs, and service tests than a document based prototype.
* The application must keep its lifecycle and archive rules consistent across related records.

### Option 3: Use Notion as the live tracker

Keep the content records in Notion and build an interface around its API or connected workspace. (basis: the user provided Notion page “LinkedIn Content Studio”.)

**Pros**:

* The strategy and existing LinkedIn workspace already live in Notion.
* Notion offers flexible pages and databases without requiring the app to maintain every content record.

**Cons**:

* Adds a runtime integration, credentials or user authorization, synchronization behavior, and an external dependency.
* Moves product data outside the existing API and account ownership model, while complicating the custom workflow and metrics.

### Interface composition

**One Content settings view with sections (chosen)** groups Channels, Pillars, and Checklist in one workspace. A section index can reuse the account settings pattern, with a side navigation on wide screens and a horizontal list on narrow screens (basis: `apps/web/design.md` and `apps/web/src/app/settings/`). The tradeoff is that the page can scroll on mobile.

**Separate settings tabs** would give each resource more space and reduce the length of the page (basis: `apps/web/src/components/ui/tabs.tsx`). The tradeoff is extra navigation between three related lists and less visibility of the overall setup.

**A dedicated channel version editor page (chosen)** gives a long draft a stable writing area and room for idea context. A dialog would keep the user closer to the idea list, but would constrain a 50,000 character draft and become awkward on mobile (basis: AC-4, AC-13, `apps/web/design.md`, and the `frontend-design` skill).

The editor keeps unsaved local text when a revision conflict occurs. The user can load the latest saved draft or explicitly save their draft over it using the latest revision. This preserves the expected revision safeguard while providing a recovery path without silent overwrites (basis: AC-13 and optimistic concurrency control).

Add and Edit dialogs reuse the existing dialog component, while archive confirmation reuses the established confirmation pattern (basis: `apps/web/src/components/ui/dialog.tsx`, `apps/web/src/components/confirm-dialog.tsx`, and AC-11).

### Idea inbox ordering update

The Ideas list now puts ideas with unfinished work, including new ideas without active versions, ahead of ideas whose active versions are all Published or Analyzed. If an idea has both unfinished and published versions, unfinished work keeps the idea in the first group. The first group follows the idea update time, while the published only group follows its latest actual publication timestamp. This keeps recent work visible while preserving a clear final group for completed publishing. (basis: the engineer's sorting preference, AC-5, AC-8, and the `ContentIdea` and `ContentChannelVersion` date and status fields.)

**Fix the existing endpoint and cursor (chosen)** applies the grouping and sort keys in the account scoped Ideas query. It reuses the existing filters and route, and returns a cursor that preserves the complete order.

**Sort only in the web client (not chosen)** is smaller, but only sorts the current page and can put later ideas ahead of earlier pages.

**Add a parallel sorted endpoint (not chosen)** allows a gradual cutover, but duplicates filters and ownership checks for a narrow change. Replacing the existing idea list directly is also unnecessary because the current API and data model already support the required values.

Actual publication order uses the saved time zone. A missing publication time is treated as the start of that local date. No data migration is required because the needed status and date fields already exist.

Version date filters use the lifecycle date already shown by the calendar: planned date before publication, actual date after publication. This prevents a published version from matching both its former planned date and its actual date. The calendar remains month scoped and returns the complete month rather than paging events, because its grid needs the full event set for that month; it must not silently truncate results. Checklist pages follow their saved position and ID, matching the existing settings service.

## Rationale

The feature needs one shared idea with independently scheduled and analyzed channel versions. It also needs account scoped filters, archive behavior, historical weekly targets, and safe concurrent draft edits. The existing PostgreSQL and Prisma models are a better fit for these relationships than a single JSON document. The application already centralizes data access in the NestJS API, so putting the feature there preserves the required user isolation pattern. (basis: relational integrity and the account isolation rules in `AGENTS.md`.)

The Notion page is a strategy reference, not a request to synchronize records. Keeping it as guidance avoids adding credentials and synchronization failure modes. The feature will retain its emphasis on evidence and useful learning, while editable channels, pillars, and formats avoid hardcoding a LinkedIn or job search workflow. (basis: the user provided Notion page “LinkedIn Content Studio” and the requested generic tracker.)

A 24 hour idempotency key makes a retried bulk create safe, while an expected revision prevents a stale draft from replacing a newer one. (basis: idempotency keys for retryable writes and optimistic concurrency control.)

One settings view fits the three small strategy lists and uses a navigation pattern already familiar to DayStackUp users. A dedicated editor page is the safer fit for the large plain text draft, especially on mobile. Showing the idea’s brief and evidence beside the draft keeps the source visible without competing with the writing area. Explicit conflict choices protect both the saved version and the user’s unsaved text (basis: `apps/web/design.md`, `apps/web/src/app/settings/`, AC-4, AC-13, and the `frontend-design` skill).

## References

**Project sources**:

* `AGENTS.md`, existing API ownership, Prisma access, and account isolation rules.
* `apps/api/AGENTS.md`, API module, validation, migration, and service conventions.
* `apps/web/AGENTS.md`, protected route and server versus client data access conventions.
* `apps/web/design.md`, `apps/web/src/app/settings/`, and `apps/web/src/components/ui/`, existing visual, settings, and dialog patterns.
* `frontend-design` skill, `.agents/skills/frontend-design/`.
* Notion page “LinkedIn Content Studio”, purpose, content strategy, workflow, quality checklist, and success definition.

**Practices & standards**:

* Relational integrity for data with explicit ownership and relationships.
* Idempotency keys for safe retries of multi record creation.
* Optimistic concurrency checks to prevent lost updates.
* Explicit user confirmation for destructive actions and concurrent draft replacement.
