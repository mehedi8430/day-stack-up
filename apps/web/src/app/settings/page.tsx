import { serverApi } from "@/lib/api/server";
import { requireUser } from "@/lib/auth";
import { AccountSettings } from "./_components/account-settings";
import { SettingsForm } from "./_components/settings-form";
import { SettingsNav } from "./_components/settings-nav";
import { NotificationSettings } from "./_components/notification-settings";

export default async function SettingsPage() {
  const [workGoals, profile, user] = await Promise.all([
    serverApi.settings.getWorkGoals(),
    serverApi.settings.getProfile(),
    requireUser(),
  ]);

  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 lg:px-8 lg:py-10">
      <header className="space-y-1 pb-6 lg:pb-8">
        <h1 className="text-2xl font-semibold tracking-tight">Settings</h1>
        <p className="text-sm text-muted-foreground">
          Manage your account and how DayStackUp works for you.
        </p>
      </header>

      <div className="lg:grid lg:grid-cols-[220px_minmax(0,1fr)] lg:gap-10">
        <SettingsNav />

        <div className="mt-8 space-y-10 lg:mt-0">
          <AccountSettings initialProfile={profile} email={user.email ?? ""} />
          <SettingsForm initialWorkGoals={workGoals} />
          <NotificationSettings />
        </div>
      </div>
    </div>
  );
}
