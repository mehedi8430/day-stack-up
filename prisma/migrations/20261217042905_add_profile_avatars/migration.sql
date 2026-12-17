-- CreateTable
CREATE TABLE "profile_avatars" (
    "user_id" UUID NOT NULL,
    "mime_type" TEXT NOT NULL,
    "data" BYTEA NOT NULL,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "profile_avatars_pkey" PRIMARY KEY ("user_id")
);

-- AddForeignKey
ALTER TABLE "profile_avatars" ADD CONSTRAINT "profile_avatars_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

ALTER TABLE "profile_avatars"
  ADD CONSTRAINT "profile_avatars_mime_type_check"
  CHECK ("mime_type" IN ('image/jpeg', 'image/png', 'image/webp', 'image/gif'));

ALTER TABLE "profile_avatars"
  ADD CONSTRAINT "profile_avatars_size_check"
  CHECK (octet_length("data") > 0 AND octet_length("data") <= 2097152);

-- RLS policies: not expressible in schema.prisma. Mirrors the existing
-- user_settings policy style.
ALTER TABLE "profile_avatars" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own profile avatar"
  ON "profile_avatars" FOR SELECT USING (auth.uid() = "user_id");
CREATE POLICY "Users can insert own profile avatar"
  ON "profile_avatars" FOR INSERT WITH CHECK (auth.uid() = "user_id");
CREATE POLICY "Users can update own profile avatar"
  ON "profile_avatars" FOR UPDATE USING (auth.uid() = "user_id");
CREATE POLICY "Users can delete own profile avatar"
  ON "profile_avatars" FOR DELETE USING (auth.uid() = "user_id");
