import { useMutation } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { ApiProblem } from "./browser-api";

const FIRST_SERVER_ERROR = 500;
const CONFLICT = 409;

/** Refusals after which the page must show the new data at once. */
const RELOAD_AT_ONCE = ["stale_version", "match_failed"];

/** True if the API clearly said no, so nothing was saved. After a lost connection nobody knows. */
const wasRefused = (error: unknown): error is ApiProblem =>
  error instanceof ApiProblem && error.problem.status < FIRST_SERVER_ERROR;

type LastAttempt = Readonly<{ key: string; content: string }>;

/**
 * Saves a change, then reloads the data of the current page. If `onSaved` returns an address, it goes there
 * instead: loading a page that the user leaves would only cost time and requests.
 *
 * `save` also gets an idempotency key. Sending the same thing again after a lost connection uses the same key,
 * so the API does it only once.
 */
export function useSave<Input, Result>(
  save: (input: Input, idempotencyKey: string) => Promise<Result>,
  onSaved?: (result: Result) => string | void,
) {
  const router = useRouter();
  const lastAttempt = useRef<LastAttempt | null>(null);
  const isOutOfDate = useRef(false);

  // After any other conflict, reload when the form closes. Doing it at once could remove the form,
  // and its explanation with it.
  useEffect(
    () => () => {
      if (isOutOfDate.current) router.refresh();
    },
    [router],
  );

  return useMutation({
    mutationFn: (input: Input) => {
      const content = JSON.stringify(input) ?? "";
      if (lastAttempt.current?.content !== content) lastAttempt.current = { key: crypto.randomUUID(), content };
      return save(input, lastAttempt.current.key);
    },
    onSuccess: (result) => {
      lastAttempt.current = null;
      isOutOfDate.current = false;
      const nextPage = onSaved?.(result);
      if (nextPage) router.push(nextPage);
      else router.refresh();
    },
    onError: (error) => {
      if (!wasRefused(error)) return;
      lastAttempt.current = null;
      if (RELOAD_AT_ONCE.includes(error.problem.code)) router.refresh();
      else if (error.problem.status === CONFLICT) isOutOfDate.current = true;
    },
  });
}
