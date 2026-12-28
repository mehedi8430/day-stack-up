ALTER TABLE "content_channel_versions"
  DROP CONSTRAINT "content_channel_versions_status_check",
  DROP CONSTRAINT "content_channel_versions_published_fields_check";

UPDATE "content_channel_versions"
SET "status" = 'analyzed'
WHERE "status" = 'reviewed';

ALTER TABLE "content_channel_versions"
  ADD CONSTRAINT "content_channel_versions_status_check"
  CHECK ("status" IN ('selected', 'draft', 'review', 'scheduled', 'published', 'analyzed'));

ALTER TABLE "content_channel_versions"
  ADD CONSTRAINT "content_channel_versions_published_fields_check"
  CHECK (
    "status" NOT IN ('published', 'analyzed')
    OR (
      "actual_date" IS NOT NULL
      AND "post_url" IS NOT NULL
      AND "post_url" ~* '^https?://'
    )
  );
