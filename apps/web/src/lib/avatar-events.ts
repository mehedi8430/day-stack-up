export const AVATAR_UPDATED_EVENT = "daystackup:avatar-updated";

export function notifyAvatarUpdated(): void {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(AVATAR_UPDATED_EVENT));
  }
}
