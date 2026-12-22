-- CreateTable
CREATE TABLE "content_ideas" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "user_id" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "title_normalized" TEXT NOT NULL,
    "brief" TEXT,
    "evidence_note" TEXT,
    "pillar_id" UUID,
    "archived_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "content_ideas_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "content_evidence_links" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "content_idea_id" UUID NOT NULL,
    "url" TEXT NOT NULL,
    "label" TEXT,

    CONSTRAINT "content_evidence_links_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "content_pillars" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "user_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "name_normalized" TEXT NOT NULL,
    "description" TEXT,
    "archived_at" TIMESTAMPTZ(6),

    CONSTRAINT "content_pillars_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "content_channels" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "user_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "name_normalized" TEXT NOT NULL,
    "profile_url" TEXT,
    "archived_at" TIMESTAMPTZ(6),

    CONSTRAINT "content_channels_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "content_checklist_items" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "user_id" UUID NOT NULL,
    "label" TEXT NOT NULL,
    "label_normalized" TEXT NOT NULL,
    "position" INTEGER NOT NULL DEFAULT 0,
    "archived_at" TIMESTAMPTZ(6),

    CONSTRAINT "content_checklist_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "content_channel_versions" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "user_id" UUID NOT NULL,
    "idea_id" UUID NOT NULL,
    "channel_id" UUID NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'selected',
    "format" TEXT,
    "draft_text" TEXT,
    "revision" INTEGER NOT NULL DEFAULT 1,
    "planned_date" DATE,
    "planned_time" TIME(6),
    "actual_date" DATE,
    "actual_time" TIME(6),
    "time_zone" TEXT,
    "post_url" TEXT,
    "review_due_date" DATE,
    "review_due_date_overridden" BOOLEAN NOT NULL DEFAULT false,
    "learning_note" TEXT,
    "reviewed_at" TIMESTAMPTZ(6),
    "archived_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "content_channel_versions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "content_version_checklists" (
    "channel_version_id" UUID NOT NULL,
    "checklist_item_id" UUID NOT NULL,
    "label" TEXT NOT NULL,
    "position" INTEGER NOT NULL,
    "checked" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "content_version_checklists_pkey" PRIMARY KEY ("channel_version_id","checklist_item_id")
);

-- CreateTable
CREATE TABLE "content_version_metrics" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "channel_version_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "normalized_name" TEXT NOT NULL,
    "value" DECIMAL(14,4) NOT NULL,

    CONSTRAINT "content_version_metrics_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "content_weekly_goals" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "user_id" UUID NOT NULL,
    "effective_week_start" DATE NOT NULL,
    "weekly_target" INTEGER NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "content_weekly_goals_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "content_bulk_create_requests" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "user_id" UUID NOT NULL,
    "idempotency_key" TEXT NOT NULL,
    "request_hash" TEXT NOT NULL,
    "created_version_ids" UUID[],
    "expires_at" TIMESTAMPTZ(6) NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "content_bulk_create_requests_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "idx_content_ideas_user_updated" ON "content_ideas"("user_id", "updated_at", "id");

-- CreateIndex
CREATE INDEX "idx_content_ideas_user_pillar" ON "content_ideas"("user_id", "pillar_id");

-- CreateIndex
CREATE UNIQUE INDEX "content_ideas_user_title_normalized_key" ON "content_ideas"("user_id", "title_normalized");

-- CreateIndex
CREATE INDEX "idx_content_evidence_links_idea" ON "content_evidence_links"("content_idea_id");

-- CreateIndex
CREATE INDEX "idx_content_pillars_user_archived" ON "content_pillars"("user_id", "archived_at");

-- CreateIndex
CREATE UNIQUE INDEX "content_pillars_user_name_normalized_key" ON "content_pillars"("user_id", "name_normalized");

-- CreateIndex
CREATE INDEX "idx_content_channels_user_archived" ON "content_channels"("user_id", "archived_at");

-- CreateIndex
CREATE UNIQUE INDEX "content_channels_user_name_normalized_key" ON "content_channels"("user_id", "name_normalized");

-- CreateIndex
CREATE INDEX "idx_content_checklist_user_order" ON "content_checklist_items"("user_id", "archived_at", "position");

-- CreateIndex
CREATE UNIQUE INDEX "content_checklist_user_label_normalized_key" ON "content_checklist_items"("user_id", "label_normalized");

-- CreateIndex
CREATE INDEX "idx_content_versions_user_status_planned" ON "content_channel_versions"("user_id", "status", "planned_date");

-- CreateIndex
CREATE INDEX "idx_content_versions_user_review_due" ON "content_channel_versions"("user_id", "review_due_date");

-- CreateIndex
CREATE INDEX "idx_content_versions_user_updated" ON "content_channel_versions"("user_id", "updated_at", "id");

-- CreateIndex
CREATE INDEX "idx_content_versions_channel" ON "content_channel_versions"("channel_id");

-- CreateIndex
CREATE UNIQUE INDEX "content_channel_versions_idea_channel_key" ON "content_channel_versions"("idea_id", "channel_id");

-- CreateIndex
CREATE INDEX "idx_content_version_checklist_item" ON "content_version_checklists"("checklist_item_id");

-- CreateIndex
CREATE UNIQUE INDEX "content_version_metrics_version_name_key" ON "content_version_metrics"("channel_version_id", "normalized_name");

-- CreateIndex
CREATE INDEX "idx_content_weekly_goals_user_week" ON "content_weekly_goals"("user_id", "effective_week_start");

-- CreateIndex
CREATE UNIQUE INDEX "content_weekly_goals_user_week_key" ON "content_weekly_goals"("user_id", "effective_week_start");

-- CreateIndex
CREATE INDEX "idx_content_bulk_create_expires" ON "content_bulk_create_requests"("expires_at");

-- CreateIndex
CREATE UNIQUE INDEX "content_bulk_create_user_key" ON "content_bulk_create_requests"("user_id", "idempotency_key");

-- AddForeignKey
ALTER TABLE "content_ideas" ADD CONSTRAINT "content_ideas_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "content_ideas" ADD CONSTRAINT "content_ideas_pillar_id_fkey" FOREIGN KEY ("pillar_id") REFERENCES "content_pillars"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "content_evidence_links" ADD CONSTRAINT "content_evidence_links_content_idea_id_fkey" FOREIGN KEY ("content_idea_id") REFERENCES "content_ideas"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "content_pillars" ADD CONSTRAINT "content_pillars_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "content_channels" ADD CONSTRAINT "content_channels_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "content_checklist_items" ADD CONSTRAINT "content_checklist_items_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "content_channel_versions" ADD CONSTRAINT "content_channel_versions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "content_channel_versions" ADD CONSTRAINT "content_channel_versions_idea_id_fkey" FOREIGN KEY ("idea_id") REFERENCES "content_ideas"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "content_channel_versions" ADD CONSTRAINT "content_channel_versions_channel_id_fkey" FOREIGN KEY ("channel_id") REFERENCES "content_channels"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "content_version_checklists" ADD CONSTRAINT "content_version_checklists_channel_version_id_fkey" FOREIGN KEY ("channel_version_id") REFERENCES "content_channel_versions"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "content_version_checklists" ADD CONSTRAINT "content_version_checklists_checklist_item_id_fkey" FOREIGN KEY ("checklist_item_id") REFERENCES "content_checklist_items"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "content_version_metrics" ADD CONSTRAINT "content_version_metrics_channel_version_id_fkey" FOREIGN KEY ("channel_version_id") REFERENCES "content_channel_versions"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "content_weekly_goals" ADD CONSTRAINT "content_weekly_goals_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "content_bulk_create_requests" ADD CONSTRAINT "content_bulk_create_requests_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE ON UPDATE NO ACTION;
