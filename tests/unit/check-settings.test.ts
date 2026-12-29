import { afterEach, expect, test, vi } from "vitest";
import { checkSettings } from "@/server/check-settings";

const good = {
  APP_URL: "https://app.example.test",
  API_URL: "http://api:8080/api/v1",
  FILES_ORIGIN: "https://files.example.test",
  OIDC_ISSUER: "https://auth.example.test/realms/bureauflow",
  OIDC_CLIENT_ID: "web",
  OIDC_CLIENT_SECRET: "test",
  SESSION_REDIS_URL: "redis://sessions:6379/0",
};

afterEach(() => vi.restoreAllMocks());

test("lets the server start with good settings", () => {
  const exit = vi.spyOn(process, "exit").mockImplementation(() => undefined as never);
  checkSettings(good);
  expect(exit).not.toHaveBeenCalled();
});

test("stops the server and names the bad setting without its value", () => {
  const exit = vi.spyOn(process, "exit").mockImplementation(() => undefined as never);
  const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
  checkSettings({ ...good, FILES_ORIGIN: "http://files.example.test" });
  expect(exit).toHaveBeenCalledWith(1);
  expect(log.mock.calls[0]![0]).toContain("FILES_ORIGIN: must use https");
  expect(log.mock.calls[0]![0]).not.toContain("files.example.test");
});
