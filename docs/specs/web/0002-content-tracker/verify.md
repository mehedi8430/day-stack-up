# Verify: generic content tracker · spec 0002 · updated 2026-12-28
_Steps derived from spec 0002 acceptance criteria. `/check verify` runs these; `/test` locks the durable ones._

## UI / manual
- [ ] Sign in and open `/content` → setup creates a weekly target of 2 and the four starter checklist items, with no channels or pillars → AC-1. Confirm the profile time zone takes precedence, and the browser time zone is used when the profile has none.
- [ ] Save an idea with a padded title, brief, evidence note, and HTTP or HTTPS links → the title is trimmed and the fields persist → AC-2. Submit the same title with different capitalization → a conflict appears and the form values remain → AC-2, AC-13.
- [ ] With account owned channel and pillar records available, filter Ideas and Board by title, channel, pillar, version status, and date range → results match the filters → AC-8. Page forward in Ideas or Board → the next cursor returns the next account scoped results. Also check ordering with new ideas, unfinished versions, mixed unfinished and published versions, and published only ideas → new and unfinished ideas come first by idea update time, mixed ideas stay ahead, published only ideas come last by latest actual publication timestamp, and paging has no gaps or duplicates → AC-8.
- [ ] For a version with planned and actual dates in different ranges, filter the Ideas and Board lists and inspect the Calendar → before publication, the planned date is used; after Published or Analyzed, only the actual date is used. Open a month with many matching versions → every matching event is returned, with no silent truncation → AC-8.
- [ ] Page through checklist settings with items sharing a position → items remain ordered by position then ID, with no duplicates or gaps → AC-3, AC-8.
- [ ] As a second account, try to list the first account's idea and reference its pillar → the idea is not visible and the foreign pillar is rejected → AC-12.
- [ ] Make the API unavailable during a load → the page shows an error and offers retry. Check the empty inbox → it guides the next action without placeholder content → AC-13.
- [ ] Check desktop navigation and the six item mobile navigation → both include Content → AC-14.

## Commands
- [ ] `npm run db:validate` → the Prisma schema is valid → AC-1.
- [ ] `npm run prisma:generate` → Prisma Client generates from the content schema → AC-1.
- [ ] `npm run build --workspace @daystackup/api` → the authenticated content API builds → AC-1, AC-2, AC-8, AC-12.
- [ ] `npm run build --workspace @daystackup/web` → the protected Content route builds → AC-13, AC-14.
- [ ] `npm run test` → repository tests pass → AC-1, AC-2, AC-8, AC-12, AC-13.
- [ ] `npm run lint` → lint completes without errors → AC-1, AC-2, AC-8, AC-12, AC-13, AC-14.

## Acceptance criteria coverage
- AC-1 covered by setup defaults and the time zone precedence check.
- AC-2 covered by idea capture, normalized title uniqueness, and evidence link validation.
- AC-8 covered by title, channel, pillar, status, date, cursor, and Ideas ordering checks.
- AC-12 covered by account scoped queries and foreign pillar rejection.
- AC-13 covered by preserved form values, errors, retry, and honest empty state.
- AC-14 covered by desktop and mobile navigation.

## Additional workflow checks
- [ ] Add, edit, archive, and restore a channel, pillar, and checklist item → names stay unique even when archived, and checklist order is preserved → AC-3, AC-11.
- [ ] Create versions for several active channels at once → each version starts at Selected and copies the current checklist → AC-4.
- [ ] Retry version creation with the same key and payload → the original versions return. Reuse the key with a changed payload → a conflict appears → AC-4.
- [ ] Save a draft with line breaks and a format → the text and new revision persist only after explicit save → AC-4, AC-14.
- [ ] Save a draft using an older revision → the save conflicts and keeps local text available for an explicit choice → AC-13.
- [ ] Move a version to Scheduled without a planned date → validation prevents the change. Add a date and time zone → the version saves with that time zone → AC-5.
- [ ] Publish a version without an actual date or HTTP or HTTPS post link → validation prevents the change. Add both → the version publishes and gets a review date seven calendar days later → AC-5, AC-6.
- [ ] Change the actual publication date before changing the suggested review date → the suggestion updates. Manually change the review date, then correct publication again → the manual date stays → AC-6.
- [ ] Mark a published version Analyzed without a learning note → the version is analyzed. Add or clear a note afterward → the change is saved → AC-5, AC-10.
- [ ] Save common metrics as whole numbers, custom metrics as decimals, and an empty metric set → values remain distinct from zero and the snapshot is replaced as one save → AC-10.
- [ ] Check and uncheck separate checklist items on a version → each saved state changes independently and does not block publication → AC-10.
- [ ] Change the weekly target → the new value applies from the current Saturday, while earlier weeks retain their prior target → AC-9.
- [ ] Publish versions across channels, including an archived idea and an archived version → weekly progress counts only active versions published in the selected Saturday to Friday week → AC-9, AC-11.
- [ ] Open Overview with a profile time zone and with no profile time zone → the profile wins when present, otherwise the browser time zone sets the current week, upcoming dates, and due reviews → AC-7, AC-9.
- [ ] Open a month with scheduled and published versions → scheduled versions appear on planned dates and published versions on actual dates, and the month result includes every matching version → AC-7, AC-8.
- [ ] Search and filter ideas, board versions, and calendar versions by title, channel, pillar, status, and date → results match the selected filters. Ideas and board versions page through account scoped cursors; the calendar returns the complete selected month → AC-8, AC-12.
- [ ] Archive an idea and a version, then restore each → archived records leave active views and progress, and restore keeps their drafts and results → AC-11.
- [ ] Try to read or change another account's channel, idea, version, result, checklist, or goal by identifier → the API does not expose or change the record → AC-12.
- [ ] Submit invalid URLs, negative metrics, fractional common metrics, and duplicate metric names → validation explains the error and keeps entered values → AC-2, AC-3, AC-10, AC-13.

## Build 6 checks
- [ ] List ideas with no active versions, unfinished versions, mixed unfinished and published versions, and only published or analyzed versions → each group follows the specified priority and keyset pages have no gaps or duplicates → AC-8.
- [ ] Publish or review versions in different saved time zones, with one actual time unset → Ideas ordering uses each saved time zone and treats a missing time as the start of that local date → AC-8.
- [ ] Give a version different planned and actual dates → Ideas, Board, and Calendar use the planned date before publication and actual date after publication. Return more than 500 matching versions for one month → every event is included → AC-8.
- [ ] Open Content on desktop and mobile, then trigger a failed idea or draft save → navigation remains available, entered values remain, and the error is announced as an alert → AC-13, AC-14.
