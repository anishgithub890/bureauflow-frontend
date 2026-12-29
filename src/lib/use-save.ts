import { useMutation } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { ApiProblem } from "./browser-api";

/** Saves a change, then reloads the data of the current page. */
export function useSave<Input, Result>(save: (input: Input) => Promise<Result>, onSaved?: (result: Result) => void) {
  const router = useRouter();
  return useMutation({
    mutationFn: save,
    onSuccess: (result) => {
      router.refresh();
      onSaved?.(result);
    },
    onError: (error) => {
      // Load what someone else saved, so that the user can check it.
      if (error instanceof ApiProblem && error.problem.code === "stale_version") router.refresh();
    },
  });
}
