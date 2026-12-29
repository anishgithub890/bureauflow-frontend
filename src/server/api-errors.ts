import "server-only";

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
