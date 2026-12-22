-- Consolidate content tracker child tables into JSONB fields, add in-row
-- creation keys for idempotent bulk version creation, enforce same-user
-- ownership on relationships, and add RLS policies for every content table.

-- Add new columns before backfilling from the child tables.
ALTER TABLE "content_ideas"
  ADD COLUMN "evidence_links" JSONB NOT NULL DEFAULT '[]';

ALTER TABLE "content_channel_versions"
  ADD COLUMN "checklist" JSONB NOT NULL DEFAULT '[]',
  ADD COLUMN "metrics" JSONB NOT NULL DEFAULT '[]',
  ADD COLUMN "creation_key" TEXT;

-- Preserve existing evidence links in idea order, checklist snapshots, metrics
-- snapshots, and idempotency keys.
UPDATE "content_ideas" AS idea
SET "evidence_links" = COALESCE(
  (
    SELECT jsonb_agg(
      jsonb_build_object(
        'id', link."id",
        'url', link."url",
        'label', link."label"
      )
      ORDER BY link."id"
    )
    FROM "content_evidence_links" AS link
    WHERE link."content_idea_id" = idea."id"
  ),
  '[]'::jsonb
);

UPDATE "content_channel_versions" AS version
SET "checklist" = COALESCE(
  (
    SELECT jsonb_agg(
      jsonb_build_object(
        'itemId', item."checklist_item_id",
        'label', item."label",
        'position', item."position",
        'checked', item."checked"
      )
      ORDER BY item."position", item."checklist_item_id"
    )
    FROM "content_version_checklists" AS item
    WHERE item."channel_version_id" = version."id"
  ),
  '[]'::jsonb
);

UPDATE "content_channel_versions" AS version
SET "metrics" = COALESCE(
  (
    SELECT jsonb_agg(
      jsonb_build_object(
        'id', metric."id",
        'name', metric."name",
        'normalizedName', metric."normalized_name",
        'value', metric."value"
      )
      ORDER BY metric."normalized_name"
    )
    FROM "content_version_metrics" AS metric
    WHERE metric."channel_version_id" = version."id"
  ),
  '[]'::jsonb
);

UPDATE "content_channel_versions" AS version
SET "creation_key" = request."idempotency_key"
FROM "content_bulk_create_requests" AS request
WHERE version."id" = ANY(request."created_version_ids");

-- Remove the superseded child tables and retry table.
DROP TABLE "content_evidence_links";
DROP TABLE "content_version_checklists";
DROP TABLE "content_version_metrics";
DROP TABLE "content_bulk_create_requests";

-- Replace single column version foreign keys with same user composite keys.
ALTER TABLE "content_channel_versions"
  DROP CONSTRAINT "content_channel_versions_idea_id_fkey",
  DROP CONSTRAINT "content_channel_versions_channel_id_fkey";

CREATE UNIQUE INDEX "content_ideas_user_id_id_key"
  ON "content_ideas"("user_id", "id");

CREATE UNIQUE INDEX "content_channels_user_id_id_key"
  ON "content_channels"("user_id", "id");

ALTER TABLE "content_channel_versions"
  ADD CONSTRAINT "content_channel_versions_user_id_idea_id_fkey"
  FOREIGN KEY ("user_id", "idea_id")
  REFERENCES "content_ideas"("user_id", "id")
  ON DELETE CASCADE
  ON UPDATE NO ACTION;

ALTER TABLE "content_channel_versions"
  ADD CONSTRAINT "content_channel_versions_user_id_channel_id_fkey"
  FOREIGN KEY ("user_id", "channel_id")
  REFERENCES "content_channels"("user_id", "id")
  ON DELETE RESTRICT
  ON UPDATE NO ACTION;

CREATE UNIQUE INDEX "content_versions_user_creation_key_channel_key"
  ON "content_channel_versions"("user_id", "creation_key", "channel_id");

-- Prisma cannot express a cross-table ownership check for the nullable
-- pillar reference, so enforce it with a trigger while keeping the existing
-- single column foreign key and ON DELETE SET NULL behavior.
CREATE OR REPLACE FUNCTION "public"."content_ideas_same_user_pillar"()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW."pillar_id" IS NOT NULL AND NOT EXISTS (
    SELECT 1
    FROM "public"."content_pillars"
    WHERE "id" = NEW."pillar_id"
      AND "user_id" = NEW."user_id"
  ) THEN
    RAISE EXCEPTION 'content_ideas.pillar_id must belong to the same user'
      USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS "content_ideas_same_user_pillar_check" ON "public"."content_ideas";
CREATE TRIGGER "content_ideas_same_user_pillar_check"
BEFORE INSERT OR UPDATE OF "pillar_id", "user_id" ON "public"."content_ideas"
FOR EACH ROW
EXECUTE FUNCTION "public"."content_ideas_same_user_pillar"();

-- RLS policies: not expressible in schema.prisma. Mirrors the existing
-- user_settings and profile_avatars policy style.
ALTER TABLE "content_ideas" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "content_pillars" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "content_channels" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "content_checklist_items" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "content_channel_versions" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "content_weekly_goals" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own content ideas"
  ON "content_ideas" FOR SELECT USING (auth.uid() = "user_id");
CREATE POLICY "Users can insert own content ideas"
  ON "content_ideas" FOR INSERT WITH CHECK (auth.uid() = "user_id");
CREATE POLICY "Users can update own content ideas"
  ON "content_ideas" FOR UPDATE USING (auth.uid() = "user_id");
CREATE POLICY "Users can delete own content ideas"
  ON "content_ideas" FOR DELETE USING (auth.uid() = "user_id");

CREATE POLICY "Users can view own content pillars"
  ON "content_pillars" FOR SELECT USING (auth.uid() = "user_id");
CREATE POLICY "Users can insert own content pillars"
  ON "content_pillars" FOR INSERT WITH CHECK (auth.uid() = "user_id");
CREATE POLICY "Users can update own content pillars"
  ON "content_pillars" FOR UPDATE USING (auth.uid() = "user_id");
CREATE POLICY "Users can delete own content pillars"
  ON "content_pillars" FOR DELETE USING (auth.uid() = "user_id");

CREATE POLICY "Users can view own content channels"
  ON "content_channels" FOR SELECT USING (auth.uid() = "user_id");
CREATE POLICY "Users can insert own content channels"
  ON "content_channels" FOR INSERT WITH CHECK (auth.uid() = "user_id");
CREATE POLICY "Users can update own content channels"
  ON "content_channels" FOR UPDATE USING (auth.uid() = "user_id");
CREATE POLICY "Users can delete own content channels"
  ON "content_channels" FOR DELETE USING (auth.uid() = "user_id");

CREATE POLICY "Users can view own content checklist items"
  ON "content_checklist_items" FOR SELECT USING (auth.uid() = "user_id");
CREATE POLICY "Users can insert own content checklist items"
  ON "content_checklist_items" FOR INSERT WITH CHECK (auth.uid() = "user_id");
CREATE POLICY "Users can update own content checklist items"
  ON "content_checklist_items" FOR UPDATE USING (auth.uid() = "user_id");
CREATE POLICY "Users can delete own content checklist items"
  ON "content_checklist_items" FOR DELETE USING (auth.uid() = "user_id");

CREATE POLICY "Users can view own content channel versions"
  ON "content_channel_versions" FOR SELECT USING (auth.uid() = "user_id");
CREATE POLICY "Users can insert own content channel versions"
  ON "content_channel_versions" FOR INSERT WITH CHECK (auth.uid() = "user_id");
CREATE POLICY "Users can update own content channel versions"
  ON "content_channel_versions" FOR UPDATE USING (auth.uid() = "user_id");
CREATE POLICY "Users can delete own content channel versions"
  ON "content_channel_versions" FOR DELETE USING (auth.uid() = "user_id");

CREATE POLICY "Users can view own content weekly goals"
  ON "content_weekly_goals" FOR SELECT USING (auth.uid() = "user_id");
CREATE POLICY "Users can insert own content weekly goals"
  ON "content_weekly_goals" FOR INSERT WITH CHECK (auth.uid() = "user_id");
CREATE POLICY "Users can update own content weekly goals"
  ON "content_weekly_goals" FOR UPDATE USING (auth.uid() = "user_id");
CREATE POLICY "Users can delete own content weekly goals"
  ON "content_weekly_goals" FOR DELETE USING (auth.uid() = "user_id");
