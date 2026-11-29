import type { ApiRequest } from "../request";
import type {
  MilestoneInput,
  MilestoneListResult,
  MilestoneReorderInput,
  MilestoneResult,
  SuccessResult,
} from "../contracts";
import { apiPaths } from "../paths";

export function createMilestonesApi(request: ApiRequest) {
  return {
    getForHabit: (habitId: string) =>
      request<MilestoneListResult>(
        "GET",
        apiPaths.milestones.forHabit(habitId),
      ),
    create: (habitId: string, input: MilestoneInput) =>
      request<MilestoneResult>(
        "POST",
        apiPaths.milestones.create(habitId),
        input,
      ),
    reorder: (habitId: string, input: MilestoneReorderInput) =>
      request<SuccessResult>(
        "POST",
        apiPaths.milestones.reorder(habitId),
        input,
      ),
    update: (id: string, input: MilestoneInput) =>
      request<MilestoneResult>(
        "PATCH",
        apiPaths.milestones.update(id),
        input,
      ),
    delete: (id: string) =>
      request<SuccessResult>("DELETE", apiPaths.milestones.delete(id)),
  };
}
