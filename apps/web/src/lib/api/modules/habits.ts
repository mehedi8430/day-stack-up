import type { ApiRequest } from "../request";
import type {
  CompletionSetInput,
  CompletionToggleInput,
  HabitCreateInput,
  HabitCreateResult,
  HabitInitialData,
  HabitMutationResult,
  HabitResult,
  HabitUpdateInput,
  SuccessResult,
} from "../contracts";
import { apiPaths } from "../paths";

export function createHabitsApi(request: ApiRequest) {
  return {
    getInitialData: () =>
      request<HabitInitialData>("GET", apiPaths.habits.initialData),
    create: (input: HabitCreateInput) =>
      request<HabitCreateResult>("POST", apiPaths.habits.create, input),
    update: (id: string, input: HabitUpdateInput) =>
      request<HabitMutationResult>(
        "PATCH",
        apiPaths.habits.update(id),
        input,
      ),
    delete: (id: string) =>
      request<SuccessResult>("DELETE", apiPaths.habits.delete(id)),
    reorder: (ids: string[]) =>
      request<SuccessResult>("POST", apiPaths.habits.reorder, { ids }),
    toggleCompletion: (input: CompletionToggleInput) =>
      request<SuccessResult>("POST", apiPaths.habits.toggleCompletion, input),
    setCompletion: (input: CompletionSetInput) =>
      request<SuccessResult>("POST", apiPaths.habits.setCompletion, input),
    saveNotes: (id: string, notes: string | null) =>
      request<SuccessResult>("PATCH", apiPaths.habits.saveNotes(id), {
        notes,
      }),
    archive: (id: string) =>
      request<HabitResult>("POST", apiPaths.habits.archive(id)),
    restore: (id: string) =>
      request<HabitResult>("POST", apiPaths.habits.restore(id)),
  };
}
