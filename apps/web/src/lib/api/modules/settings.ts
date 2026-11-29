import type { ApiRequest } from "../request";
import type {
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
  };
}
