import type { ApiRequest } from "../request";
import type {
  ProfileAvatarImage,
  ProfileAvatarResult,
  ProfileSettings,
  ProfileSettingsResult,
  WorkGoalSettings,
  WorkGoalSettingsResult,
} from "../contracts";
import { apiPaths } from "../paths";

export function createSettingsApi(request: ApiRequest) {
  return {
    getWorkGoals: () =>
      request<WorkGoalSettings>("GET", apiPaths.settings.workGoals),
    saveWorkGoals: (input: WorkGoalSettings) =>
      request<WorkGoalSettingsResult>(
        "PUT",
        apiPaths.settings.workGoals,
        input,
      ),
    getProfile: () =>
      request<ProfileSettings>("GET", apiPaths.settings.profile),
    saveProfile: (input: ProfileSettings) =>
      request<ProfileSettingsResult>(
        "PUT",
        apiPaths.settings.profile,
        input,
      ),
    getAvatar: async (): Promise<ProfileAvatarImage> => {
      const response = await request.raw("GET", apiPaths.settings.avatar);
      return {
        data: await response.arrayBuffer(),
        mimeType:
          response.headers.get("content-type") ?? "application/octet-stream",
      };
    },
    uploadAvatar: (file: File) => {
      const formData = new FormData();
      formData.append("avatar", file);
      return request<ProfileAvatarResult>(
        "PUT",
        apiPaths.settings.avatar,
        formData,
      );
    },
    deleteAvatar: () =>
      request<ProfileAvatarResult>("DELETE", apiPaths.settings.avatar),
  };
}
