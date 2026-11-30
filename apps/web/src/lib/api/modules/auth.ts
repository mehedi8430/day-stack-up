import type { ApiRequest } from "../request";
import type { AuthenticatedUser } from "../contracts";
import { apiPaths } from "../paths";

export function createAuthApi(request: ApiRequest) {
  return {
    me: () => request<AuthenticatedUser>("GET", apiPaths.auth.me),
    localBootstrap: () => request<void>("POST", apiPaths.auth.localBootstrap),
  };
}
