"use client";

import * as React from "react";
import Image from "next/image";
import { useMutation } from "@tanstack/react-query";
import { Loader2, Trash2, Upload } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { browserApi } from "@/lib/api/browser";
import { notifyAvatarUpdated } from "@/lib/avatar-events";
import {
  PROFILE_AVATAR_TYPES,
  validateProfileAvatarFile,
} from "@/lib/settings";
import { cn } from "@/lib/utils";
import { SettingsRow } from "./settings-section";

type AvatarStatus = "loading" | "ready" | "missing";

interface ProfileAvatarUploaderProps {
  name: string;
  email: string;
}

export function ProfileAvatarUploader({
  name,
  email,
}: ProfileAvatarUploaderProps) {
  const [avatarStatus, setAvatarStatus] =
    React.useState<AvatarStatus>("loading");
  const [avatarRevision, setAvatarRevision] = React.useState("");
  const fileInputRef = React.useRef<HTMLInputElement>(null);

  const initial = (
    name.trim().charAt(0) ||
    email.trim().charAt(0) ||
    "U"
  ).toUpperCase();

  const uploadMutation = useMutation({
    mutationFn: (file: File) => browserApi.settings.uploadAvatar(file),
  });
  const removeMutation = useMutation({
    mutationFn: () => browserApi.settings.deleteAvatar(),
  });
  const uploading = uploadMutation.isPending;
  const removing = removeMutation.isPending;
  const busy = uploading || removing;

  const avatarSrc =
    avatarStatus === "missing"
      ? null
      : `/api/avatar${avatarRevision ? `?v=${encodeURIComponent(avatarRevision)}` : ""}`;

  const handleFileChange = async (
    event: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    const validationError = validateProfileAvatarFile(file);
    if (validationError) {
      toast.error(validationError);
      return;
    }

    try {
      await uploadMutation.mutateAsync(file);
      setAvatarRevision(String(Date.now()));
      setAvatarStatus("loading");
      notifyAvatarUpdated();
      toast.success("Profile picture updated");
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Failed to upload profile picture",
      );
    }
  };

  const handleRemove = async () => {
    try {
      await removeMutation.mutateAsync();
      setAvatarStatus("missing");
      setAvatarRevision("");
      notifyAvatarUpdated();
      toast.success("Profile picture removed");
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Failed to remove profile picture",
      );
    }
  };

  return (
    <SettingsRow className="flex flex-col gap-4 sm:flex-row sm:items-center">
      <div
        role="img"
        aria-label="Profile picture"
        className="relative flex size-20 shrink-0 items-center justify-center overflow-hidden rounded-full bg-violet-200 text-2xl font-semibold text-violet-800 dark:bg-violet-900 dark:text-violet-200"
      >
        <span aria-hidden="true">{initial}</span>
        {avatarSrc && (
          <Image
            key={avatarSrc}
            src={avatarSrc}
            alt=""
            fill
            sizes="80px"
            unoptimized
            className={cn(
              "object-cover transition-opacity",
              uploading && "opacity-50",
            )}
            onLoad={() => setAvatarStatus("ready")}
            onError={() => setAvatarStatus("missing")}
          />
        )}
        {uploading && (
          <Loader2
            aria-hidden="true"
            className="absolute size-6 animate-spin text-white drop-shadow"
          />
        )}
      </div>

      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold leading-5">Profile picture</p>
        <p className="mt-0.5 text-xs text-muted-foreground">
          JPEG, PNG, WebP, or GIF up to 2 MB.
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => fileInputRef.current?.click()}
            disabled={busy}
          >
            {uploading ? (
              <Loader2 aria-hidden="true" className="animate-spin" />
            ) : (
              <Upload aria-hidden="true" />
            )}
            {uploading
              ? "Uploading..."
              : avatarStatus === "ready"
                ? "Change picture"
                : "Upload picture"}
          </Button>
          {avatarStatus === "ready" && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void handleRemove()}
              disabled={busy}
              className="text-destructive hover:text-destructive"
            >
              {removing ? (
                <Loader2 aria-hidden="true" className="animate-spin" />
              ) : (
                <Trash2 aria-hidden="true" />
              )}
              {removing ? "Removing..." : "Remove"}
            </Button>
          )}
          <input
            ref={fileInputRef}
            type="file"
            accept={PROFILE_AVATAR_TYPES.join(",")}
            className="hidden"
            onChange={(event) => void handleFileChange(event)}
            disabled={busy}
          />
        </div>
      </div>
    </SettingsRow>
  );
}
