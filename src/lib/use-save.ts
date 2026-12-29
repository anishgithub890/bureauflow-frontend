import { useMutation } from "@tanstack/react-query";
import { useRouter } from "next/navigation";

/** Saves a change, then reloads the data of the current page. */
export function useSave<Input, Result>(save: (input: Input) => Promise<Result>, onSaved?: (result: Result) => void) {
  const router = useRouter();
  return useMutation({
    mutationFn: save,
    onSuccess: (result) => {
      router.refresh();
      onSaved?.(result);
    },
  });
}
