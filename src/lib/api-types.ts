import type { components } from "@/generated/api";

/** A type from the API contract, for example Schema<"Invoice">. */
export type Schema<Name extends keyof components["schemas"]> = components["schemas"][Name];
