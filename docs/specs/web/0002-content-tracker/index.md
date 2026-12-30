# 0002. Add a generic content tracker

**Date**: 2026-12-20
**Status**: In Progress

## Summary

The Content area gives you one place to collect ideas, prepare channel drafts, plan publication dates, and learn from results. It draws on the strategy in your LinkedIn Content Studio while keeping channels, pillars, and checklist settings editable. The API and database stay within DayStackUp’s existing authenticated stack.

## Requirements

**User stories**:

* As a creator, I want to capture an idea as soon as I have a real project or learning moment, so I can decide later whether and where to publish it.
* As a creator, I want to adapt one idea into separate drafts for different channels, so the content can fit each channel.
* As a creator, I want to plan, publish, and review each channel version, so I can learn from the work without optimizing only for reach.

**Acceptance criteria**:

* **AC-1**: A signed in user can initialize the Content area once. It creates a weekly publication target of 2 and editable starter checklist items for accuracy, one clear message, evidence, and takeaway. It creates no channels or pillars. Repeating setup does not duplicate or reset existing settings.
* **AC-2**: A signed in user can capture an idea with a required title, optional brief, optional pillar, optional evidence note, and zero or more labeled evidence links. Titles are trimmed and unique per account without regard to case, including archived ideas. An idea does not require a channel or publication date. Evidence, channel, and post links accept HTTP or HTTPS URLs only.
* **AC-3**: A user can create custom channels, pillars, and checklist items, edit them, archive them, and restore them. Names are required, trimmed, and unique per account without regard to case, including archived records. Channels may have an optional profile URL; pillars may have an optional description; checklist items have a saved order. No channel or pillar is preloaded.
* **AC-4**: A user can create one channel version per idea and channel. Each version has its own optional format, plain text draft of up to 50,000 characters, planned publication date and optional time, actual publication date and optional time, published post URL, results, and review. A user can add several versions to an idea in one all or nothing request. Retrying that request with the same account, key, and payload within 24 hours returns the original result. Reusing the key with a different payload returns a conflict.
* **AC-5**: Channel versions start at Selected and use the fixed stages Selected, Draft, Review, Scheduled, Published, and Analyzed. Stage changes are explicit. A version may move backward before publication and may skip forward when the destination requirements are met. Scheduled requires a planned date. A missed planned date remains Scheduled and is shown as overdue. Published requires an actual date and an HTTP or HTTPS post URL. A learning note is optional. Published and Analyzed are not moved back to an earlier stage. When a planned or actual date is set, the version saves the profile time zone or the browser time zone if no profile zone is set.
* **AC-6**: A published version receives a suggested review date seven calendar days after its actual publish date. The user can change it, but a review date cannot precede publication. Correcting the actual date recalculates the suggested date only until the user has manually changed it. The review date and actual date use the version’s saved time zone.
* **AC-7**: The protected `/content` area has Overview, Ideas, Board, Calendar, and Content settings tabs. The Overview opens first. The Ideas inbox includes ideas with no channel versions. The board groups channel versions by stage. The month calendar shows one version on its planned date before publication and actual date after publication, and each day cell offers a quick add action that captures an idea and creates Scheduled versions on that date. The overview shows current weekly publication progress, scheduled versions in the next seven days, and reviews due. No view treats reach or engagement as the primary success measure.
* **AC-8**: Ideas, the board, and the calendar support title search and filters for channel, pillar, status, and date. List API results are cursor paginated, with a default page size of 25 and a maximum of 100, except `/calendar`, which returns all matching versions for one requested month without a cursor. In the Ideas list, ideas with no non archived versions or at least one non archived version outside Published and Analyzed appear first, ordered by idea update time descending and then ID descending. An idea with both published and unfinished versions stays in this first group. Ideas with one or more non archived versions, all Published or Analyzed, appear last, ordered by their most recent actual publication timestamp descending and then ID descending. Actual publication timestamps use the saved time zone, with a missing time treated as the start of that local date. Archived versions do not affect group or order. Idea cursors preserve this order across pages. Version date filters use planned date before Published or Analyzed and actual date for Published or Analyzed. The calendar uses the same lifecycle based date.
* **AC-9**: The weekly goal is an editable whole number from 1 to 50, starting at 2. Progress counts non archived channel versions actually published during the Saturday to Friday week, across all channels. Goal changes apply to the current Saturday to Friday week and retain the prior target for earlier weeks. Week boundaries use the profile time zone, or the browser time zone when the profile has none.
* **AC-10**: A results review stores one editable snapshot per version. It supports nonnegative whole numbers for views or impressions, reactions, comments, shares, and clicks, plus optional named custom metrics that may be decimal. Missing values are distinct from zero. Metrics and the learning note are both optional at every stage. The user can check or uncheck each advisory checklist item separately on each version. Checklist state does not block scheduling or publication.
* **AC-11**: Archiving an idea hides it and its versions from active views and weekly progress while preserving them for restore. A version can also be archived independently. Archiving a channel prevents new versions but preserves existing versions and results. Archiving a pillar preserves existing idea links. Archiving a checklist item preserves its copied checks on existing versions. Restoring any archived record is supported.
* **AC-12**: Every content record and query is scoped to the signed in account. Another account cannot read, change, archive, or restore it, including through nested relations or identifiers. API mutations validate ownership of every referenced record.
* **AC-13**: Draft saves use an expected revision. A stale save returns a conflict instead of silently overwriting newer text. Failed saves and field validation errors preserve entered values and show actionable errors. Failed loads show an error and retry action. Empty views explain the next useful action and never use fake content.
* **AC-14**: The existing top navigation gains Content. The mobile bottom navigation gains Content as a sixth item. Draft editing uses plain text with line breaks, explicit save, and visible success or error state.

## Decision

**Chosen option**: Option 2, build a private relational content workflow in DayStackUp (basis: `AGENTS.md`, `apps/api/AGENTS.md`, and the account scoped relationships and queries this feature requires).

Use the existing NestJS API, Prisma schema, PostgreSQL database, Supabase authentication, and Next.js web app. Treat the Notion page as strategy guidance, not as a live content data source or publishing integration.

**Interface approach**: Keep Content views in a route backed workspace. Group channel, pillar, and checklist management in one settings view, and open each channel version in a dedicated editor page. Keep the idea’s context beside its draft and use the existing theme tokens and components (basis: `apps/web/design.md`, `apps/web/src/app/settings/`, and the `frontend-design` skill).

**Implementation skills**: `frontend-design` (`mehedi8430/day-stack-up`, `.agents/skills/frontend-design/`)

## Feature design

**Data model sketch**:

| Entity | Key fields and relationships |
| --- | --- |
| `ContentIdea` | `id`, `userId`, `title`, `titleNormalized`, optional `brief`, optional `evidenceNote`, `evidenceLinks` JSONB array, optional `pillarId`, `archivedAt`, timestamps. One account owns many ideas. An idea has zero or one pillar, zero or more evidence links, and many channel versions. Each evidence link stores `id`, required HTTP or HTTPS `url`, and optional `label` in the order supplied. `(userId, titleNormalized)` is unique, including archived ideas. |
| `ContentPillar` | `id`, `userId`, `name`, `nameNormalized`, optional `description`, `archivedAt`. `(userId, nameNormalized)` is unique, including archived pillars. |
| `ContentChannel` | `id`, `userId`, `name`, `nameNormalized`, optional `profileUrl`, `archivedAt`. `(userId, nameNormalized)` is unique, including archived channels. |
| `ContentChecklistItem` | `id`, `userId`, `label`, `labelNormalized`, `position`, `archivedAt`. `(userId, labelNormalized)` is unique, including archived items. |
| `ContentChannelVersion` | `id`, `userId`, `ideaId`, `channelId`, `status`, optional `format`, optional `draftText`, `revision`, optional `creationKey`, optional planned date and time, optional actual date and time, optional saved IANA time zone until a date is set, optional `postUrl`, optional `reviewDueDate`, `reviewDueDateOverridden`, optional `learningNote`, `checklist` JSONB array, `metrics` JSONB array, optional `reviewedAt`, `archivedAt`, timestamps. Each version belongs to one idea and one channel. `(ideaId, channelId)` is unique. |
| `ContentWeeklyGoal` | `id`, `userId`, `effectiveWeekStart` date, `weeklyTarget`, `createdAt`. One target per account and Saturday week start; target is an integer from 1 to 50. The first target is 2. |

`checklist` stores an immutable per-version snapshot of `itemId`, copied `label` and `position`, and `checked`, preserving the wording used at creation. `metrics` stores the version’s metrics with `id`, name, normalized name, and nonnegative numeric value; metric names remain unique per version without regard to case, and common engagement counts remain whole numbers. `creationKey` records the idempotency key on each created version for the 24 hour retry window. Database constraints enforce same-account relationships for versions and idea pillars, and RLS policies cover all six content tables.

`titleNormalized`, `nameNormalized`, and `labelNormalized` are server generated from trimmed, case folded values. All owner and relation queries include `userId`. A version’s archived state and its idea’s archived state are separate, so restoring an idea does not restore a version that had already been archived by itself. Archiving a parent idea hides its versions without overwriting their own state. Archiving a channel or pillar does not remove existing relations. Checklist entries are copied to each new version; later checklist edits apply only to new versions.

Add indexes for account scoped idea ordering and search, account plus version status and planned date, account plus review due date, and account plus effective goal week. Idea cursor ordering is deterministic by unfinished priority, then idea update time or most recent actual publication timestamp, and record ID. Version cursors use update time and record ID. Channel and pillar cursors use ID. Checklist cursors use saved position and ID. The month scoped calendar does not use a cursor and returns its complete matching result set.

**State transitions**:

* Idea: Active → Archived → Active. An active idea can have no channel versions and remain in the Ideas inbox.
* Channel version: Selected → Draft → Review → Scheduled → Published → Analyzed. Before Published, explicit transitions may move backward or skip forward when the destination’s required fields are valid. Scheduled requires a planned date. Published requires actual date and post URL. A learning note is optional. Published and Analyzed are terminal stages, though saved details and results may be corrected.
* Review due date: on first publication, default to the actual publish date plus seven calendar days. Manual changes set `reviewDueDateOverridden`. Correcting the actual date recalculates only a date that has not been overridden.
* Archive: ideas and channel versions can be archived and restored. A parent idea hides all its versions from active views. Archived versions, channels, pillars, and checklist items cannot be newly selected where applicable.

**API surface**:

All routes below are under `/api/content`, use the existing bearer token guard, and return the standard `{ success: true, data }` or `{ success: false, error }` shape. All list routes except `/calendar`, including configuration lists, use a cursor and page size. The default page size is 25 and the maximum is 100. `/calendar` is month scoped and returns all matching versions for the requested month. Create and update inputs are validated with the existing Zod validation pattern.

| Endpoint | Method | Key inputs | Key outputs | Auth | Key errors |
| --- | --- | --- | --- | --- | --- |
| `/setup` | `POST` | Valid IANA `timeZone` for the current browser when profile time zone is unset | Initial goal and starter checklist; no channels or pillars | Signed in account | Invalid time zone or storage error |
| `/overview` | `GET` | `timeZone` when profile setting is unset | Current goal and published count, next seven days of scheduled versions, reviews due | Signed in account | Invalid time zone; database error |
| `/ideas` | `GET` | `cursor`, `pageSize`, `q`, `channelId`, `pillarId`, `status`, date range | Paginated ideas, next cursor | Signed in account | Invalid filter or cursor |
| `/ideas` | `POST` | Title, optional brief, pillar, evidence note, and evidence links | Idea | Signed in account | Duplicate title, invalid URL or reference |
| `/ideas/:id` | `PATCH` | Editable idea fields | Updated idea | Signed in account | Not found or not owned; duplicate title; invalid field |
| `/ideas/:id/archive` and `/ideas/:id/restore` | `POST` | Idea ID | Updated archive state | Signed in account | Not found or not owned |
| `/ideas/:id/versions` | `POST` | Nonempty channel ID list, idempotency key, optional planned date and time zone | Created channel versions with copied checklist entries and channel summary; versions with a planned date start Scheduled | Signed in account | All or nothing validation; repeated key with different payload; already used channel |
| `/versions` | `GET` | `cursor`, `pageSize`, optional `ideaId`, title query, channel, pillar, status, date range | Paginated versions with channel summary | Signed in account | Invalid filter or cursor |
| `/versions/:id` | `GET`, `PATCH` | Version ID; editable fields and `expectedRevision` on update | Version with draft, dates, time zone, checklist, results, channel, and idea context | Signed in account | Not found or not owned; stale revision; invalid field |
| `/versions/:id/transition` | `POST` | Target status, required publication or review fields, valid `timeZone` when setting a date | Updated version and milestone dates | Signed in account | Invalid transition; missing scheduled date, publish date, or URL |
| `/versions/:id/results` | `PUT` | Metrics and learning note | Saved metric snapshot and learning note | Signed in account | Invalid or negative metric; duplicate metric name; not found |
| `/versions/:id/checklist/:itemId` | `PUT` | `checked: boolean` | Saved checked state | Signed in account | Not found, not owned, or checklist item not assigned to version |
| `/versions/:id/archive` and `/versions/:id/restore` | `POST` | Version ID | Updated archive state | Signed in account | Not found or not owned |
| `/calendar` | `GET` | `month: YYYY-MM`, `timeZone` when profile setting is unset, optional filters | All matching versions for the month, using the lifecycle based calendar date | Signed in account | Invalid month, time zone, or filter |
| `/channels`, `/pillars`, `/checklist` | `GET`, `POST`, `PATCH` | Cursor and page size; `includeArchived` on list; resource fields; update includes its ID | Paginated resources with archive state | Signed in account | Duplicate name; invalid URL or field; not found |
| `/channels/:id/archive`, `/pillars/:id/archive`, `/checklist/:id/archive` and matching `/restore` routes | `POST` | Resource ID | Updated archive state | Signed in account | Not found or not owned |
| `/goal` | `GET`, `PUT` | `timeZone` when profile setting is unset; `weeklyTarget` on update | Current target and effective week start | Signed in account | Target outside 1 to 50; invalid time zone |

When a profile time zone exists, it takes precedence over a request time zone for weekly boundaries. Otherwise, the client sends its browser IANA time zone. A channel version stores the time zone used when its planned date or time is set. Only the transition endpoint changes lifecycle status. Results save metrics and learning note in one database transaction. Checklist writes set the requested boolean value rather than toggling it.

Version date filters use one lifecycle based date: `plannedDate` for Selected, Draft, Review, and Scheduled versions; `actualDate` for Published and Analyzed versions. This applies to the Ideas list, version list, and calendar month selection. An idea list date range matches when at least one of its non archived versions has that date in range. The calendar places each version on the same date. An archived idea is excluded from active results even if its versions are otherwise active.

**Screen composition**:

* **Workspace navigation**: `/content` opens Overview. Route backed links lead to `/content`, `/content/ideas`, `/content/board`, `/content/calendar`, and `/content/settings`. The current view is clear to keyboard and screen reader users. On narrow screens, the links scroll horizontally. The existing app navigation continues to link to Content.
* **Ideas and version creation**: Keep idea capture and search in Ideas. Each idea row can open an Add channel versions dialog with active channels as checkboxes. Channels already used for that idea are unavailable with a clear explanation. The user submits the selected channels as one request. The client creates the key with `crypto.randomUUID()` once for the selection, keeps it while the request outcome is unknown, and reuses it only for an identical retry. A new selection gets a new key. On success, channel version rows appear under that idea with the channel, stage, and an Edit draft link. Failed requests keep the selection and show an actionable error. If there are no active channels, the dialog links to Content settings.
* **Calendar quick add**: Each in-month day cell header for today or a future date has an Add idea button labelled with that date; past day cells omit it. It opens a quick add dialog showing the fixed planned date, title, optional brief, and active channel checkboxes. At least one channel is required. Saving creates the idea and one Scheduled version per selected channel on that date, reusing an idempotency key for identical retries, then refreshes the calendar. If version creation fails after the idea is saved, the dialog keeps the saved idea and shows an actionable error. When there are no active channels, the dialog links to Content settings. Day cells show at most two version tiles; when more versions fall on a day, a +N more button opens a dialog listing every version for that day.
* **Content settings**: Use one page with Channels, Pillars, and Checklist sections. A sticky section index sits beside the content on wide screens and becomes a horizontal section list on narrow screens, matching the existing account settings pattern. Each section shows active items in rows, with an Add action near its heading. Add and Edit open a dialog with explicit Save. Rows show the name and any optional profile URL or description. Checklist items display their saved order. An Archived disclosure loads archived rows with `includeArchived` and offers Restore. Archive requires confirmation. Empty sections explain the next action, and failed loads offer retry.
* **Channel version editor**: Open `/content/versions/[versionId]` as a dedicated page, not a dialog. Its heading identifies the idea, channel, and current stage, with a clear link back to Ideas. On wide screens, the main column contains the format selector and plain text draft, while a context column shows the idea brief, pillar, and evidence links. On narrow screens, the draft comes first and the context follows it. The draft preserves line breaks, enforces the 50,000 character limit, and shows a character count. Save is explicit, with visible saving, success, and error states. The editor does not autosave. Future publication and review controls stay within this page as separate sections when their build steps land.
* **Stale draft recovery**: A stale revision response keeps the unsaved local text and fetches the latest saved revision. Show both versions with two explicit choices: load the saved draft, confirming before replacing local text, or save the local draft over the latest version using its revision. Never retry a stale write silently. A new conflict repeats this recovery flow.
* **Shared visual language**: Use the existing semantic theme tokens, typography, spacing, and shared controls. Keep the idea context useful but secondary to the draft. Do not add a separate palette or decorative dashboard elements.

**Value sourcing**:
| Action | Value produced or displayed | Source |
| --- | --- | --- |
| Initialize the tracker | Initial weekly target, initial checklist, and empty channel and pillar lists | This decision: target 2; editable checklist seeds for accuracy, one clear message, evidence, and takeaway; no channels or pillars |
| Capture an idea | Title, brief, pillar, evidence note, and evidence links | Request fields; owner ID from the authenticated Supabase user |
| Create channel versions | Channel association, initial Selected or Scheduled status, planned date and time zone when scheduled, checklist snapshot, and retry result | Request channel IDs, optional planned date and time zone, active account owned records, status from this decision, active checklist rows, and request idempotency key |
| Save a draft | Draft text, format, and new revision | Request fields; revision checked against the stored version |
| Schedule a version | Planned local date and optional time, saved time zone, and calendar position | Request date, time, and time zone; profile time zone or validated browser IANA time zone supplied by the client |
| Publish a version | Actual date and optional time, post URL, and suggested review date | Request date, time, URL, and time zone; review date derived as seven calendar days after actual date in the saved time zone |
| Correct publication details | Revised suggested review date, unless manually overridden | New actual date plus `reviewDueDateOverridden` stored on the version |
| Complete an analysis | Analyzed stage and analysis date | Optional learning note from request; `reviewedAt` from server clock; metrics may be absent |
| Record results | Metric names and values, learning note | Request fields, stored as one editable snapshot per version |
| Show the overview | Weekly target, published count, upcoming versions, due reviews | Goal schedule; actual publish dates; planned dates for Scheduled versions; review due dates; current local date derived from profile or request time zone |
| Show the calendar | Version date and month position | Planned date before publication; actual date for Published and Analyzed; query month and profile or request time zone |
| Change the weekly target | New target and current effective Saturday | Request target; current date from server clock in profile time zone or validated request time zone |
| Filter and page lists | Matching records and next cursor | Validated query filters and account owned records. Ideas without non archived versions or with any version outside Published and Analyzed sort first by `ContentIdea.updatedAt` descending, then ID descending. Ideas with only non archived Published or Analyzed versions sort last by their latest actual date and optional time, interpreted in the saved time zone; a missing time is the start of that local date. Sort descending, then by ID descending. Archived versions do not affect idea priority. Version lists sort by update time and ID, channels and pillars by ID, and checklist items by position and ID. The idea cursor carries its priority and sort key; other cursors carry their corresponding order keys. `/calendar` returns the complete matching month without a cursor. |
| Manage channels, pillars, and checklist items | Resource fields, active or archived state, and checklist order | Account scoped resource lists; `archivedAt` and `position` fields; `includeArchived` on management list requests; channel and pillar cursors by ID; checklist cursor by position and ID |
| Create versions from an idea | Available channels, already used channels, and created version rows | Active channel list; versions filtered by `ideaId`; selected channel IDs; `crypto.randomUUID()` creates one idempotency key, reused for an identical retry |
| Edit a channel version | Idea title, brief, pillar, evidence links, channel name, stage, format, draft text, and revision | `GET /versions/:id` with its idea and channel relations; stored version revision and fields |
| Resolve a stale draft | Latest saved text and revision, plus the unsaved local draft | Refetched `GET /versions/:id` response and the editor’s local state; the user’s explicit conflict choice |

**Key invariants**:

* Every record belongs to one authenticated account. Every query filters by that account, and the API verifies ownership across every relationship.
* An idea and channel pair can have at most one channel version. Archived records retain their unique names and keys.
* Version status changes only through explicit transition requests, except versions created with a planned date by calendar quick add start as Scheduled. Scheduled and Published required fields are validated before the transition commits; the Analyzed learning note is optional.
* Common metric names are limited to views or impressions, reactions, comments, shares, and clicks. Metric values are nonnegative; common counts are integers and custom values may be decimal.
* Target changes take effect at the start of the current Saturday week. Earlier weekly goals remain available for historical progress.
* Multi version creation, results updates, and checklist snapshots use database transactions. A repeated bulk creation key returns the saved result for the same request during its 24 hour lifetime.
* Active views and weekly progress omit archived ideas and versions. An archived channel cannot be used for new versions, while its existing versions remain visible.
* The Content area is private, requires the existing session, and adds no third party publishing or analytics access.

**Security model**:

All content is private to the signed in Supabase account. The NestJS API derives the owner from `@CurrentUser()` and applies `userId` to every query. It rejects cross account identifiers and references even if the caller knows their IDs. URLs are validated as HTTP or HTTPS. No regulated data, external publishing credentials, or public endpoints are introduced.

**Configuration required**:

No new environment variables, secrets, or third party credentials.

**Critical test scenarios**:

* Happy path: initialize defaults, capture an unassigned idea, create channel versions, draft, schedule, publish, and review one version. Verifies **AC-1**, **AC-2**, **AC-4**, **AC-5**, **AC-6**, **AC-10**.
* Idea ordering and dates: list ideas with no versions, unfinished versions, mixed unfinished and published versions, and only published or analyzed versions. Verify unfinished and new ideas come first by idea update time, mixed ideas stay in that group, published only ideas come last by latest publication timestamp, and cursor pagination has no gaps or duplicates. Filter a version by a range containing its planned date but not its actual date, then by a range containing its actual date but not its planned date; only the lifecycle based date matches. Verify a calendar month returns every matching version in that month without truncation. Verifies **AC-8**.
* Calendar and overview: dates, weekly progress, upcoming versions, and due reviews use the selected local time zone and the correct planned or actual date. Verifies **AC-7**, **AC-9**.
* Failure case: a bulk retry with the same key and payload returns the same versions; a changed payload conflicts. A stale draft revision cannot overwrite a newer draft. Verifies **AC-4**, **AC-13**.
* Validation: invalid transitions, missing scheduled or publication fields, negative metrics, duplicate names, and non HTTP URLs return field errors without clearing the form. Verifies **AC-3**, **AC-5**, **AC-10**, **AC-13**.
* Settings and draft editing: active and archived settings are distinct, restore preserves records, bulk version creation excludes channels already used by the idea, and a stale save preserves local text until the user chooses how to resolve it. Verifies **AC-3**, **AC-4**, **AC-11**, **AC-13**, **AC-14**.
* Archive and restore: archived ideas and versions disappear from active lists and progress, while restoring ideas, versions, channels, pillars, and checklist items preserves prior details and results. Verifies **AC-11**.
* Auth and ownership: an unauthenticated request is rejected, and one account cannot read or mutate another account’s idea, channel, version, metric, checklist, or goal. Verifies **AC-12**.
* Empty and load errors: empty lists guide the next action; failed reads show a retry; no placeholder content appears. Verifies **AC-13**.
* Navigation and editing: Content is available from desktop and six item mobile navigation, and explicit draft saves show their outcome. Verifies **AC-14**.

## Build plan

The web scope uses a Tracer Bullet approach. First establish the complete persistence and API foundation, then prove the capture flow through the web app, and expand that working path into channel versions, planning, and results.

1. [x] Add the confirmed Prisma models, account relations, uniqueness rules, indexes, and one new migration. Generate the client and validate migration behavior without changing historical migrations. Satisfies **AC-1**, **AC-2**, **AC-3**, **AC-4**, **AC-6**, **AC-9**, **AC-10**, **AC-11**, **AC-12**, **AC-13**.
2. [x] Build the authenticated API module and first end to end slice for setup and idea capture. Add account scoped services, Zod DTOs, cursor pagination, duplicate validation, and the protected Ideas inbox with guided empty, loading, error, and retry states. Satisfies **AC-1**, **AC-2**, **AC-8**, **AC-12**, **AC-13**, **AC-14**.
3. [x] Add reusable channel, pillar, and checklist management, archive and restore, and bulk channel version creation with copied checklist entries and idempotency creation keys for safe retries. Add the version editor with explicit save and stale revision checks. Satisfies **AC-3**, **AC-4**, **AC-11**, **AC-12**, **AC-13**, **AC-14**.
4. [x] Add validated version transitions and saved time zone handling, then the workflow board and month calendar with search and filters. Include overdue scheduled indicators and planned versus actual calendar dates. Satisfies **AC-5**, **AC-6**, **AC-7**, **AC-8**, **AC-12**, **AC-13**.
5. [x] Add weekly goal history and the server calculated overview. Add atomic result snapshots, optional learning notes, advisory checklist state, and due review indicators. Satisfies **AC-1**, **AC-6**, **AC-7**, **AC-9**, **AC-10**, **AC-12**, **AC-13**.
6. [x] Add the desktop and mobile Content navigation, finish cross view interactions, implement the Ideas list priority and matching cursor order, align version date filters and calendar month selection on the lifecycle based date, return complete month results without truncation, and add focused API and web tests for ownership, transitions, retries, time zones, archival, sorting, pagination, and accessible form feedback. Satisfies **AC-1**, **AC-2**, **AC-3**, **AC-4**, **AC-5**, **AC-6**, **AC-7**, **AC-8**, **AC-9**, **AC-10**, **AC-11**, **AC-12**, **AC-13**, **AC-14**.

## Consequences

**Positive**:

* One idea can be adapted for several channels without losing shared context or keeping one copy for every platform.
* The workflow supports evidence, accuracy, learning, and publication history rather than treating reach as the goal.
* The tracker uses the existing API, database, authentication, and user isolation model.

**Negative / tradeoffs**:

* Channel versions, checklist snapshots, weekly goal history, and idempotency creation keys add more relational data and validation than a simple notes list.
* Manual publication and results tracking requires the user to enter dates, URLs, and metrics.
* Browser time zone fallback requires the web client to send a validated IANA zone when the profile has none.
* A dedicated editor requires a route change. Resolving concurrent edits also asks the user to make an explicit choice instead of merging text automatically.
* Ideas ordering by status and publication time makes the cursor more involved than ordering by update time alone.

**Neutral**:

* The Notion strategy seeds the principles and starter checklist, but no Notion synchronization or LinkedIn publishing integration is included.
* Custom channels and formats avoid platform specific assumptions, but do not enforce external platform character limits.
* The mobile navigation contains six destinations.

## Follow-up

* [ ] `frontend-design` informed this interface decision but is not referenced in `apps/web/AGENTS.md`. Add a skill pointer there so future web UI work can find its guidance.

## Rationale

Reasoning and options: see [rationale.md](./rationale.md).
