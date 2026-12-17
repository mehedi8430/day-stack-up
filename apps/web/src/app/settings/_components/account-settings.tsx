"use client";

import * as React from "react";
import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import { browserApi } from "@/lib/api/browser";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { MAX_PROFILE_NAME_LENGTH, type ProfileSettings } from "@/lib/settings";
import {
  SettingsBox,
  SettingsField,
  SettingsFooter,
  SettingsRow,
  SettingsSection,
} from "./settings-section";
import { ProfileAvatarUploader } from "./profile-avatar-uploader";

const MIN_PASSWORD_LENGTH = 6;

function getTimeZoneOptions(current: string | null): string[] {
  let supported: string[] = [];
  try {
    supported = Intl.supportedValuesOf("timeZone");
  } catch {
    supported = [];
  }

  const zones = new Set<string>(["UTC", ...supported]);
  if (current) zones.add(current);
  return Array.from(zones).sort((a, b) => a.localeCompare(b));
}

function subscribeToNothing(): () => void {
  return () => {};
}

let cachedDetectedTimeZone: string | null = null;

function getDetectedTimeZone(): string {
  if (cachedDetectedTimeZone === null) {
    cachedDetectedTimeZone =
      Intl.DateTimeFormat().resolvedOptions().timeZone ?? "";
  }
  return cachedDetectedTimeZone;
}

function getServerTimeZone(): string {
  return "";
}

interface AccountSettingsProps {
  initialProfile: ProfileSettings;
  email: string;
}

export function AccountSettings({
  initialProfile,
  email,
}: AccountSettingsProps) {
  const [name, setName] = React.useState(initialProfile.name);
  const [selectedTimeZone, setSelectedTimeZone] = React.useState<
    string | null
  >(initialProfile.timezone);
  const detectedTimeZone = React.useSyncExternalStore(
    subscribeToNothing,
    getDetectedTimeZone,
    getServerTimeZone,
  );
  const timezone = selectedTimeZone ?? detectedTimeZone;

  const [newEmail, setNewEmail] = React.useState("");
  const [emailNotice, setEmailNotice] = React.useState<string | null>(null);
  const [sendingEmail, setSendingEmail] = React.useState(false);

  const [currentPassword, setCurrentPassword] = React.useState("");
  const [newPassword, setNewPassword] = React.useState("");
  const [confirmPassword, setConfirmPassword] = React.useState("");
  const [passwordError, setPasswordError] = React.useState<string | null>(
    null,
  );
  const [updatingPassword, setUpdatingPassword] = React.useState(false);

  const timeZones = React.useMemo(
    () => getTimeZoneOptions(timezone || initialProfile.timezone),
    [timezone, initialProfile.timezone],
  );

  const profileMutation = useMutation({
    mutationFn: (profile: ProfileSettings) =>
      browserApi.settings.saveProfile(profile),
  });
  const savingProfile = profileMutation.isPending;

  const saveProfile = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmedName = name.trim();

    if (trimmedName.length > MAX_PROFILE_NAME_LENGTH) {
      toast.error(
        `Name must be ${MAX_PROFILE_NAME_LENGTH} characters or fewer`,
      );
      return;
    }

    try {
      await profileMutation.mutateAsync({
        name: trimmedName,
        timezone: timezone || null,
      });
      setName(trimmedName);
      toast.success("Personal information saved");
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Failed to save personal information",
      );
    }
  };

  const changeEmail = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const nextEmail = newEmail.trim();
    if (!nextEmail) return;

    setSendingEmail(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.updateUser({ email: nextEmail });

      if (error) {
        toast.error(error.message);
        return;
      }

      setEmailNotice(
        `Confirmation link sent to ${nextEmail}. Your current email stays active until you confirm.`,
      );
      setNewEmail("");
      toast.success("Confirmation email sent");
    } catch {
      toast.error("Failed to start the email change");
    } finally {
      setSendingEmail(false);
    }
  };

  const changePassword = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setPasswordError(null);

    if (newPassword.length < MIN_PASSWORD_LENGTH) {
      setPasswordError(
        `New password must be at least ${MIN_PASSWORD_LENGTH} characters`,
      );
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError("New passwords do not match");
      return;
    }
    if (newPassword === currentPassword) {
      setPasswordError("New password must be different from your current one");
      return;
    }
    if (!email) {
      setPasswordError("No email is associated with this account");
      return;
    }

    setUpdatingPassword(true);
    try {
      const supabase = createClient();
      const { error: reauthError } = await supabase.auth.signInWithPassword({
        email,
        password: currentPassword,
      });

      if (reauthError) {
        setPasswordError("Current password is incorrect");
        return;
      }

      const { error } = await supabase.auth.updateUser({
        password: newPassword,
      });
      if (error) {
        setPasswordError(error.message);
        return;
      }

      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      toast.success("Password updated");
    } catch {
      setPasswordError("Failed to update your password");
    } finally {
      setUpdatingPassword(false);
    }
  };

  return (
    <>
      <SettingsSection
        id="personal-information"
        title="Personal information"
        description="How you appear in DayStackUp. Your name is optional."
      >
        <form onSubmit={saveProfile}>
          <SettingsBox>
            <ProfileAvatarUploader name={name} email={email} />

            <SettingsRow>
              <SettingsField
                label="Name"
                htmlFor="profile-name"
                hint={`Up to ${MAX_PROFILE_NAME_LENGTH} characters.`}
              >
                <Input
                  id="profile-name"
                  name="name"
                  autoComplete="name"
                  maxLength={MAX_PROFILE_NAME_LENGTH}
                  placeholder="How should we address you?"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  disabled={savingProfile}
                />
              </SettingsField>
            </SettingsRow>

            <SettingsRow>
              <SettingsField
                label="Timezone"
                htmlFor="profile-timezone"
                hint="Detected from your browser. Used for date-based progress."
              >
                <Select
                  value={timezone || undefined}
                  onValueChange={setSelectedTimeZone}
                  disabled={savingProfile}
                >
                  <SelectTrigger id="profile-timezone" className="w-full">
                    <SelectValue placeholder="Select your timezone" />
                  </SelectTrigger>
                  <SelectContent>
                    {timeZones.map((zone) => (
                      <SelectItem key={zone} value={zone}>
                        {zone}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </SettingsField>
            </SettingsRow>

            <SettingsFooter>
              <Button type="submit" disabled={savingProfile}>
                {savingProfile ? "Saving..." : "Save personal info"}
              </Button>
            </SettingsFooter>
          </SettingsBox>
        </form>
      </SettingsSection>

      <SettingsSection
        id="email"
        title="Email"
        description="The address you use to sign in. Changing it requires confirming the new address."
      >
        <form onSubmit={changeEmail} aria-label="Email settings">
          <SettingsBox>
            <SettingsRow>
              <p className="text-sm font-semibold">Current email</p>
              <p className="mt-1 text-sm text-muted-foreground">{email}</p>
            </SettingsRow>

            <SettingsRow>
              <SettingsField
                label="New email"
                htmlFor="new-email"
                hint="We'll send a confirmation link before the change takes effect."
              >
                <Input
                  id="new-email"
                  type="email"
                  autoComplete="email"
                  placeholder="you@example.com"
                  value={newEmail}
                  onChange={(event) => setNewEmail(event.target.value)}
                  disabled={sendingEmail}
                />
              </SettingsField>
            </SettingsRow>

            {emailNotice && (
              <SettingsRow>
                <p
                  role="status"
                  className="rounded-md border bg-muted/40 p-3 text-sm"
                >
                  {emailNotice}
                </p>
              </SettingsRow>
            )}

            <SettingsFooter>
              <Button
                type="submit"
                disabled={sendingEmail || newEmail.trim().length === 0}
              >
                {sendingEmail ? "Sending..." : "Change email"}
              </Button>
            </SettingsFooter>
          </SettingsBox>
        </form>
      </SettingsSection>

      <SettingsSection
        id="password"
        title="Password"
        description="Confirm your current password to choose a new one."
      >
        <form onSubmit={changePassword} aria-label="Password settings">
          <SettingsBox>
            <SettingsRow>
              <SettingsField
                label="Current password"
                htmlFor="current-password"
              >
                <PasswordInput
                  id="current-password"
                  autoComplete="current-password"
                  value={currentPassword}
                  onChange={(event) => setCurrentPassword(event.target.value)}
                  disabled={updatingPassword}
                  required
                />
              </SettingsField>
            </SettingsRow>

            <SettingsRow>
              <SettingsField
                label="New password"
                htmlFor="new-password"
                hint={`At least ${MIN_PASSWORD_LENGTH} characters.`}
              >
                <PasswordInput
                  id="new-password"
                  autoComplete="new-password"
                  minLength={MIN_PASSWORD_LENGTH}
                  placeholder={`At least ${MIN_PASSWORD_LENGTH} characters`}
                  value={newPassword}
                  onChange={(event) => setNewPassword(event.target.value)}
                  disabled={updatingPassword}
                  required
                />
              </SettingsField>
            </SettingsRow>

            <SettingsRow>
              <SettingsField
                label="Confirm new password"
                htmlFor="confirm-password"
              >
                <PasswordInput
                  id="confirm-password"
                  autoComplete="new-password"
                  minLength={MIN_PASSWORD_LENGTH}
                  value={confirmPassword}
                  onChange={(event) => setConfirmPassword(event.target.value)}
                  disabled={updatingPassword}
                  required
                />
              </SettingsField>
            </SettingsRow>

            {passwordError && (
              <SettingsRow>
                <p className="text-sm text-destructive" role="alert">
                  {passwordError}
                </p>
              </SettingsRow>
            )}

            <SettingsFooter>
              <Button type="submit" disabled={updatingPassword}>
                {updatingPassword ? "Updating..." : "Update password"}
              </Button>
            </SettingsFooter>
          </SettingsBox>
        </form>
      </SettingsSection>
    </>
  );
}
