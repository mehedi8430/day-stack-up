# 0002 · Generic content tracker rationale

## Context

The LinkedIn Content Studio strategy focuses on useful evidence from real work. It describes capturing ideas, selecting a small weekly set, drafting, reviewing accuracy and evidence, publishing, and reflecting on results about a week later. Its pillars and audience are tailored to an engineering job search, but the workflow can also serve other channels and topics.

DayStackUp already has a private authenticated web app, a NestJS API, PostgreSQL through Prisma, and account scoped data access. This feature needs connected records for shared ideas, channel versions, goals, and results. The tracker should not turn into a publishing integration or make reach its measure of success.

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

## Rationale

The feature needs one shared idea with independently scheduled and reviewed channel versions. It also needs account scoped filters, archive behavior, historical weekly targets, and safe concurrent draft edits. The existing PostgreSQL and Prisma models are a better fit for these relationships than a single JSON document. The application already centralizes data access in the NestJS API, so putting the feature there preserves the required user isolation pattern. (basis: relational integrity and the account isolation rules in `AGENTS.md`.)

The Notion page is a strategy reference, not a request to synchronize records. Keeping it as guidance avoids adding credentials and synchronization failure modes. The feature will retain its emphasis on evidence and useful learning, while editable channels, pillars, and formats avoid hardcoding a LinkedIn or job search workflow. (basis: the user provided Notion page “LinkedIn Content Studio” and the requested generic tracker.)

A 24 hour idempotency key makes a retried bulk create safe, while an expected revision prevents a stale draft from replacing a newer one. (basis: idempotency keys for retryable writes and optimistic concurrency control.)

## References

**Project sources**:

* `AGENTS.md`, existing API ownership, Prisma access, and account isolation rules.
* `apps/api/AGENTS.md`, API module, validation, migration, and service conventions.
* `apps/web/AGENTS.md`, protected route and server versus client data access conventions.
* Notion page “LinkedIn Content Studio”, purpose, content strategy, workflow, quality checklist, and success definition.

**Practices & standards**:

* Relational integrity for data with explicit ownership and relationships.
* Idempotency keys for safe retries of multi record creation.
* Optimistic concurrency checks to prevent lost updates.
