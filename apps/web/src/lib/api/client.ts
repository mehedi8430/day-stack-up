import { createAnalyticsApi } from "./modules/analytics";
import { createAuthApi } from "./modules/auth";
import { createFocusApi } from "./modules/focus";
import { createHabitsApi } from "./modules/habits";
import { createMilestonesApi } from "./modules/milestones";
import { createPlannerApi } from "./modules/planner";
import { createApiRequest, type ApiClientOptions } from "./request";
import { createSettingsApi } from "./modules/settings";
import { createContentApi } from "./modules/content";

export { ApiError } from "./request";
export { apiPaths } from "./paths";
export type { ApiClientOptions } from "./request";

export interface ApiClient {
  auth: ReturnType<typeof createAuthApi>;
  habits: ReturnType<typeof createHabitsApi>;
  planner: ReturnType<typeof createPlannerApi>;
  milestones: ReturnType<typeof createMilestonesApi>;
  settings: ReturnType<typeof createSettingsApi>;
  focus: ReturnType<typeof createFocusApi>;
  analytics: ReturnType<typeof createAnalyticsApi>;
  content: ReturnType<typeof createContentApi>;
}

export function createApiClient(options: ApiClientOptions): ApiClient {
  const request = createApiRequest(options);

  return {
    auth: createAuthApi(request),
    habits: createHabitsApi(request),
    planner: createPlannerApi(request),
    milestones: createMilestonesApi(request),
    settings: createSettingsApi(request),
    focus: createFocusApi(request),
    analytics: createAnalyticsApi(request),
    content: createContentApi(request),
  };
}
