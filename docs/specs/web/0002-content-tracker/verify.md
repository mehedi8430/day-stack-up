# Verify: generic content tracker · spec 0002 · updated 2026-12-21
_Steps derived from spec 0002 acceptance criteria. `/check verify` runs these; `/test` locks the durable ones._

## UI / manual
- [ ] Sign in and open `/content` → setup creates a weekly target of 2 and the four starter checklist items, with no channels or pillars → AC-1. Confirm the profile time zone takes precedence, and the browser time zone is used when the profile has none.
- [ ] Save an idea with a padded title, brief, evidence note, and HTTP or HTTPS links → the title is trimmed and the fields persist → AC-2. Submit the same title with different capitalization → a conflict appears and the form values remain → AC-2, AC-13.
- [ ] With account owned channel and pillar records available, filter by title, channel, pillar, version status, and date range → results match the filters → AC-8. Page forward → the next cursor returns the next account scoped results.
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
- AC-8 covered by title, channel, pillar, status, date, and cursor checks.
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
- [ ] Mark a published version Reviewed without a learning note → validation prevents the change. Add a note → the version is reviewed → AC-5, AC-10.
- [ ] Save common metrics as whole numbers, custom metrics as decimals, and an empty metric set → values remain distinct from zero and the snapshot is replaced as one save → AC-10.
- [ ] Check and uncheck separate checklist items on a version → each saved state changes independently and does not block publication → AC-10.
- [ ] Change the weekly target → the new value applies from the current Saturday, while earlier weeks retain their prior target → AC-9.
- [ ] Publish versions across channels, including an archived idea and an archived version → weekly progress counts only active versions published in the selected Saturday to Friday week → AC-9, AC-11.
- [ ] Open Overview with a profile time zone and with no profile time zone → the profile wins when present, otherwise the browser time zone sets the current week, upcoming dates, and due reviews → AC-7, AC-9.
- [ ] Open a month with scheduled and published versions → scheduled versions appear on planned dates and published versions on actual dates → AC-7.
- [ ] Search and filter ideas, board versions, and calendar versions by title, channel, pillar, status, and date → results match the selected filters and pagination returns the next account scoped records → AC-8, AC-12.
- [ ] Archive an idea and a version, then restore each → archived records leave active views and progress, and restore keeps their drafts and results → AC-11.
- [ ] Try to read or change another account's channel, idea, version, result, checklist, or goal by identifier → the API does not expose or change the record → AC-12.
- [ ] Submit invalid URLs, negative metrics, fractional common metrics, and duplicate metric names → validation explains the error and keeps entered values → AC-2, AC-3, AC-10, AC-13.
