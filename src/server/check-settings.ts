import "server-only";
import { parseConfig } from "./config";

/** Stops the server if a setting is missing or unsafe. Next.js alone would keep running and answer every page with an error. */
export function checkSettings(env: Record<string, string | undefined>): void {
  try {
    parseConfig(env);
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  }
}
