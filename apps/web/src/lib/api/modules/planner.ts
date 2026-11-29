import type { ApiRequest } from "../request";
import type {
  PlannerTaskCreateInput,
  PlannerTaskMoveInput,
  PlannerTaskResult,
  PlannerTasksResult,
  PlannerTaskUpdateInput,
  SuccessResult,
} from "../contracts";
import { apiPaths } from "../paths";

export function createPlannerApi(request: ApiRequest) {
  return {
    getTasks: (from: string, to: string) =>
      request<PlannerTasksResult>(
        "GET",
        apiPaths.planner.tasks({ from, to }),
      ),
    createTask: (input: PlannerTaskCreateInput) =>
      request<PlannerTaskResult>("POST", apiPaths.planner.create, input),
    updateTask: (id: string, input: PlannerTaskUpdateInput) =>
      request<PlannerTaskResult>(
        "PATCH",
        apiPaths.planner.update(id),
        input,
      ),
    deleteTask: (id: string) =>
      request<SuccessResult>("DELETE", apiPaths.planner.delete(id)),
    reorderTasks: (ids: string[]) =>
      request<SuccessResult>("POST", apiPaths.planner.reorder, { ids }),
    moveTask: (id: string, input: PlannerTaskMoveInput) =>
      request<PlannerTaskResult>("POST", apiPaths.planner.move(id), input),
  };
}
