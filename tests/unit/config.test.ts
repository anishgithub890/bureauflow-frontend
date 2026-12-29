import { describe, expect, test } from "vitest";
import { parseConfig } from "@/server/config";

const valid = {
  APP_URL: "https://app.example.test",
  API_URL: "https://api.example.test/api/v1",
  OIDC_ISSUER: "https://login.example.test/realms/bureauflow",
  OIDC_CLIENT_ID: "bureauflow-web",
  OIDC_CLIENT_SECRET: "not-a-real-secret",
  SESSION_REDIS_URL: "redis://localhost:6379",
};

describe("parseConfig", () => {
  test("returns the settings", () => {
    expect(parseConfig(valid)).toMatchObject({
      appUrl: "https://app.example.test",
      apiUrl: "https://api.example.test/api/v1",
    });
  });

  test("names every missing setting without printing values", () => {
    const run = () => parseConfig({ OIDC_CLIENT_SECRET: "not-a-real-secret", APP_URL: "nonsense" });
    expect(run).toThrow(/APP_URL[^]*API_URL/);
    expect(run).not.toThrow(/not-a-real-secret/);
  });

  test("refuses an app address with a path", () => {
    expect(() => parseConfig({ ...valid, APP_URL: "https://app.example.test/x" })).toThrow(/APP_URL/);
  });

  test.each(["APP_URL", "API_URL", "OIDC_ISSUER"])("refuses plain HTTP for %s outside this computer", (name) => {
    expect(() => parseConfig({ ...valid, [name]: "http://app.example.test" })).toThrow(new RegExp(name));
    expect(() => parseConfig({ ...valid, [name]: "http://localhost:3000" })).not.toThrow();
  });
});
