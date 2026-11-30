import type { ApiRequest } from "../request";
import type { AnalyticsOverview } from "../contracts";
import { apiPaths } from "../paths";

export function createAnalyticsApi(request: ApiRequest) {
  return {
    getOverview: (from: string, to: string) =>
      request<AnalyticsOverview>(
        "GET",
        apiPaths.analytics.overview({ from, to }),
      ),
  };
}
