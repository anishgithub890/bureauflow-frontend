import "server-only";
import { TOO_MANY_REQUESTS } from "@/lib/too-many-requests";

/** The session has ended: the user must log in again. */
export class Unauthenticated extends Error {
  override name = "Unauthenticated";
}

/** The API could not be reached or gave an answer a page cannot use. */
export class ApiFailure extends Error {
  override name = "ApiFailure";
  /** The API's code for the problem, if it gave one */
  readonly code?: string;

  constructor(message: string, { code, cause }: Readonly<{ code?: string; cause?: unknown }> = {}) {
    super(message, { cause });
    this.code = code;
  }
}

/** Does not exist, or this user may not see it. The API does not say which. */
export class NotVisible extends Error {
  override name = "NotVisible";
}

/** The user made more requests in one minute than the API allows. */
export class TooManyRequests extends ApiFailure {
  override name = "TooManyRequests";
  /** The only part of an error that Next.js passes on to the error page */
  readonly digest = TOO_MANY_REQUESTS;
}
