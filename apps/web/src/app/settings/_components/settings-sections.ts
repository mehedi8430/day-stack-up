export const SETTINGS_NAV_GROUPS = [
  {
    title: "Account",
    items: [
      { id: "personal-information", label: "Personal information" },
      { id: "email", label: "Email" },
      { id: "password", label: "Password" },
    ],
  },
  {
    title: "Preferences",
    items: [
      { id: "work-goals", label: "Work goals" },
      { id: "notifications", label: "Notifications" },
    ],
  },
] as const;

export type SettingsSectionId =
  (typeof SETTINGS_NAV_GROUPS)[number]["items"][number]["id"];
