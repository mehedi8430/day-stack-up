import { serverApi } from "@/lib/api/server";
import { requireUser } from "@/lib/auth";
import { AccountSettings } from "./_components/account-settings";
import { SettingsForm } from "./_components/settings-form";

export default async function SettingsPage() {
  const [workGoals, profile, user] = await Promise.all([
    serverApi.settings.getWorkGoals(),
    serverApi.settings.getProfile(),
    requireUser(),
  ]);

  return (
    <div className="mx-auto max-w-3xl space-y-6 p-4 sm:p-8">
      <header className="space-y-2">
        <h1 className="text-2xl font-bold tracking-tight">Settings</h1>
        <p className="text-sm text-muted-foreground">
          Your account details and the preferences that shape how DayStackUp
          works for you.
        </p>
      </header>
      <AccountSettings initialProfile={profile} email={user.email ?? ""} />
      <SettingsForm initialWorkGoals={workGoals} />
    </div>
  );
}
