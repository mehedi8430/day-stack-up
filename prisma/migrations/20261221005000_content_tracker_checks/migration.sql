ALTER TABLE "content_ideas"
  ADD CONSTRAINT "content_ideas_title_check"
  CHECK ("title" <> '' AND "title" = btrim("title"));

ALTER TABLE "content_ideas"
  ADD CONSTRAINT "content_ideas_title_normalized_check"
  CHECK ("title_normalized" <> '');

ALTER TABLE "content_evidence_links"
  ADD CONSTRAINT "content_evidence_links_url_check"
  CHECK ("url" ~* '^https?://');

ALTER TABLE "content_pillars"
  ADD CONSTRAINT "content_pillars_name_check"
  CHECK ("name" <> '' AND "name" = btrim("name") AND "name_normalized" <> '');

ALTER TABLE "content_channels"
  ADD CONSTRAINT "content_channels_name_check"
  CHECK ("name" <> '' AND "name" = btrim("name") AND "name_normalized" <> '');

ALTER TABLE "content_channels"
  ADD CONSTRAINT "content_channels_profile_url_check"
  CHECK ("profile_url" IS NULL OR "profile_url" ~* '^https?://');

ALTER TABLE "content_checklist_items"
  ADD CONSTRAINT "content_checklist_items_label_check"
  CHECK ("label" <> '' AND "label" = btrim("label") AND "label_normalized" <> '');

ALTER TABLE "content_checklist_items"
  ADD CONSTRAINT "content_checklist_items_position_check"
  CHECK ("position" >= 0);

ALTER TABLE "content_channel_versions"
  ADD CONSTRAINT "content_channel_versions_status_check"
  CHECK ("status" IN ('selected', 'draft', 'review', 'scheduled', 'published', 'reviewed'));

ALTER TABLE "content_channel_versions"
  ADD CONSTRAINT "content_channel_versions_revision_check"
  CHECK ("revision" >= 1);

ALTER TABLE "content_channel_versions"
  ADD CONSTRAINT "content_channel_versions_draft_length_check"
  CHECK ("draft_text" IS NULL OR char_length("draft_text") <= 50000);

ALTER TABLE "content_channel_versions"
  ADD CONSTRAINT "content_channel_versions_time_zone_check"
  CHECK (("planned_date" IS NULL AND "actual_date" IS NULL) OR "time_zone" IS NOT NULL);

ALTER TABLE "content_channel_versions"
  ADD CONSTRAINT "content_channel_versions_scheduled_fields_check"
  CHECK ("status" <> 'scheduled' OR "planned_date" IS NOT NULL);

ALTER TABLE "content_channel_versions"
  ADD CONSTRAINT "content_channel_versions_published_fields_check"
  CHECK (
    "status" NOT IN ('published', 'reviewed')
    OR (
      "actual_date" IS NOT NULL
      AND "post_url" IS NOT NULL
      AND "post_url" ~* '^https?://'
    )
  );

ALTER TABLE "content_channel_versions"
  ADD CONSTRAINT "content_channel_versions_review_fields_check"
  CHECK ("status" <> 'reviewed' OR NULLIF(btrim("learning_note"), '') IS NOT NULL);

ALTER TABLE "content_channel_versions"
  ADD CONSTRAINT "content_channel_versions_review_date_check"
  CHECK (
    "review_due_date" IS NULL
    OR (
      "actual_date" IS NOT NULL
      AND "review_due_date" >= "actual_date"
    )
  );

ALTER TABLE "content_version_checklists"
  ADD CONSTRAINT "content_version_checklists_position_check"
  CHECK ("position" >= 0);

ALTER TABLE "content_version_metrics"
  ADD CONSTRAINT "content_version_metrics_value_check"
  CHECK ("value" >= 0);

ALTER TABLE "content_version_metrics"
  ADD CONSTRAINT "content_version_metrics_common_whole_check"
  CHECK (
    "normalized_name" NOT IN ('views', 'impressions', 'reactions', 'comments', 'shares', 'clicks')
    OR "value" = trunc("value")
  );

ALTER TABLE "content_version_metrics"
  ADD CONSTRAINT "content_version_metrics_name_check"
  CHECK ("name" <> '' AND "name" = btrim("name") AND "normalized_name" <> '');

ALTER TABLE "content_weekly_goals"
  ADD CONSTRAINT "content_weekly_goals_target_check"
  CHECK ("weekly_target" BETWEEN 1 AND 50);
