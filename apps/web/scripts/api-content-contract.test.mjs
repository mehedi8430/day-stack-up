import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "node:test";
import { apiPaths } from "../src/lib/api/paths.ts";

const webRoot = path.resolve(
  fileURLToPath(new URL(".", import.meta.url)),
  "..",
);

test("content ideas requests preserve the server cursor and selected filters", () => {
  const cursor = "opaque-cursor-value";
  const path = apiPaths.content.ideas({
    cursor,
    pageSize: 25,
    q: "project lesson",
    channelId: "channel-id",
    from: "2026-12-01",
    to: "2026-12-31",
  });
  const query = new URL(path, "http://localhost").searchParams;

  assert.equal(query.get("cursor"), cursor);
  assert.equal(query.get("pageSize"), "25");
  assert.equal(query.get("q"), "project lesson");
  assert.equal(query.get("channelId"), "channel-id");
  assert.equal(query.get("from"), "2026-12-01");
  assert.equal(query.get("to"), "2026-12-31");
});

test("content calendar requests are month scoped and do not send a page cursor", () => {
  const path = apiPaths.content.calendar({
    month: "2026-12",
    timeZone: "America/Los_Angeles",
    status: "published",
  });
  const query = new URL(path, "http://localhost").searchParams;

  assert.equal(query.get("month"), "2026-12");
  assert.equal(query.get("timeZone"), "America/Los_Angeles");
  assert.equal(query.get("status"), "published");
  assert.equal(query.has("cursor"), false);
});

test("content appears in the desktop and mobile app navigation", async () => {
  const source = await readFile(
    path.join(webRoot, "src/components/app-header.tsx"),
    "utf8",
  );

  assert.match(source, /href: "\/content", label: "Content"/);
  assert.match(source, /aria-label="Main navigation"/);
  assert.match(source, /grid-cols-6/);
});

test("ideas pagination appends rows in the order returned by the API", async () => {
  const source = await readFile(
    path.join(webRoot, "src/app/content/_components/content-ideas-inbox.tsx"),
    "utf8",
  );

  assert.match(
    source,
    /getIdeas\(\{\s*\.\.\.activeFilters,\s*cursor: nextCursor/,
  );
  assert.match(
    source,
    /setIdeas\(\(current\) => \[\.\.\.current, \.\.\.page\.ideas\]\)/,
  );
});

test("content calendar cells display the stage of each version", async () => {
  const source = await readFile(
    path.join(webRoot, "src/app/content/calendar/page.tsx"),
    "utf8",
  );

  assert.match(source, /STAGE_LABELS\[version\.status\]/);
  assert.match(source, /STAGE_BADGE_STYLES\[version\.status\]/);
  assert.match(source, /\{stageLabel\}/);
});

test("content calendar day cells quick-add ideas as scheduled versions", async () => {
  const [calendarPage, quickAddDialog] = await Promise.all([
    readFile(
      path.join(webRoot, "src/app/content/calendar/page.tsx"),
      "utf8",
    ),
    readFile(
      path.join(
        webRoot,
        "src/app/content/_components/content-calendar-quick-add-dialog.tsx",
      ),
      "utf8",
    ),
  ]);

  assert.match(calendarPage, /aria-label=\{`Add idea for \$\{formatContentDateLabel\(day\)\}`\}/);
  assert.match(calendarPage, /const canAddIdea = belongsToMonth && day >= todayDateKey/);
  assert.match(calendarPage, /setQuickAddDate\(day\)/);
  assert.match(calendarPage, /MAX_CELL_VERSIONS = 2/);
  assert.match(calendarPage, /\+\{hiddenVersionCount\} more/);
  assert.match(calendarPage, /setVersionsDialogDate\(day\)/);
  assert.match(quickAddDialog, /browserApi\.content\.createIdea/);
  assert.match(quickAddDialog, /browserApi\.content\.createVersions/);
  assert.match(quickAddDialog, /plannedDate: date/);
});

test("content editing exposes accessible errors and keeps form inputs controlled", async () => {
  const [ideaForm, versionEditor] = await Promise.all([
    readFile(
      path.join(
        webRoot,
        "src/app/content/_components/content-idea-capture-dialog.tsx",
      ),
      "utf8",
    ),
    readFile(
      path.join(webRoot, "src/app/content/_components/version-editor.tsx"),
      "utf8",
    ),
  ]);

  assert.match(ideaForm, /value={title}/);
  assert.match(ideaForm, /<p role="alert"/);
  assert.match(versionEditor, /role="alert"/);
  assert.match(versionEditor, /aria-live="polite"/);
});
