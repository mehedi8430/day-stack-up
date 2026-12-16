"use client";

import * as React from "react";
import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import { browserApi } from "@/lib/api/browser";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PasswordInput } from "@/components/ui/password-input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { MAX_PROFILE_NAME_LENGTH, type ProfileSettings } from "@/lib/settings";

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
    <Card>
      <CardHeader>
        <CardTitle>Account</CardTitle>
        <CardDescription>
          Your personal details, sign-in email, and password.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-8">
        <form onSubmit={saveProfile} className="space-y-5">
          <div className="space-y-1">
            <h2 className="text-sm font-semibold">Personal information</h2>
            <p className="text-xs text-muted-foreground">
              Used to personalize DayStackUp. Your name is optional.
            </p>
          </div>

          <div className="space-y-2">
            <Label htmlFor="profile-name">Name</Label>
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
          </div>

          <div className="space-y-2">
            <Label htmlFor="profile-timezone">Timezone</Label>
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
            <p className="text-xs text-muted-foreground">
              Detected from your browser. Used for date-based progress.
            </p>
          </div>

          <Button type="submit" disabled={savingProfile}>
            {savingProfile ? "Saving..." : "Save personal info"}
          </Button>
        </form>

        <form
          onSubmit={changeEmail}
          className="space-y-5 border-t pt-6"
          aria-label="Email settings"
        >
          <div className="space-y-1">
            <h2 className="text-sm font-semibold">Email</h2>
            <p className="text-xs text-muted-foreground">
              Changing your email requires confirming the new address.
            </p>
          </div>

          <div className="space-y-2">
            <Label htmlFor="current-email">Current email</Label>
            <Input
              id="current-email"
              type="email"
              value={email}
              readOnly
              className="bg-muted/40 text-muted-foreground"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="new-email">New email</Label>
            <Input
              id="new-email"
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              value={newEmail}
              onChange={(event) => setNewEmail(event.target.value)}
              disabled={sendingEmail}
            />
          </div>

          {emailNotice && (
            <p className="rounded-md border border-primary/30 bg-primary/5 p-3 text-sm">
              {emailNotice}
            </p>
          )}

          <Button
            type="submit"
            variant="outline"
            disabled={sendingEmail || newEmail.trim().length === 0}
          >
            {sendingEmail ? "Sending..." : "Change email"}
          </Button>
        </form>

        <form
          onSubmit={changePassword}
          className="space-y-5 border-t pt-6"
          aria-label="Password settings"
        >
          <div className="space-y-1">
            <h2 className="text-sm font-semibold">Password</h2>
            <p className="text-xs text-muted-foreground">
              Confirm your current password to set a new one.
            </p>
          </div>

          <div className="space-y-2">
            <Label htmlFor="current-password">Current password</Label>
            <PasswordInput
              id="current-password"
              autoComplete="current-password"
              value={currentPassword}
              onChange={(event) => setCurrentPassword(event.target.value)}
              disabled={updatingPassword}
              required
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="new-password">New password</Label>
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
          </div>

          <div className="space-y-2">
            <Label htmlFor="confirm-password">Confirm new password</Label>
            <PasswordInput
              id="confirm-password"
              autoComplete="new-password"
              minLength={MIN_PASSWORD_LENGTH}
              value={confirmPassword}
              onChange={(event) => setConfirmPassword(event.target.value)}
              disabled={updatingPassword}
              required
            />
          </div>

          {passwordError && (
            <p className="text-sm text-destructive" role="alert">
              {passwordError}
            </p>
          )}

          <Button type="submit" variant="outline" disabled={updatingPassword}>
            {updatingPassword ? "Updating..." : "Update password"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
