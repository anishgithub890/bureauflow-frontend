import { describe, expect, test } from "vitest";
import { parseConfig } from "@/server/config";

const valid = {
  APP_URL: "https://app.example.test",
  API_URL: "https://api.example.test/api/v1",
  FILES_ORIGIN: "https://files.example.test",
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

  test.each(["APP_URL", "FILES_ORIGIN"])("refuses a path in %s", (name) => {
    expect(() => parseConfig({ ...valid, [name]: "https://app.example.test/x" })).toThrow(new RegExp(name));
  });

  test("the API may be a neighbour in a private Docker network", () => {
    expect(parseConfig({ ...valid, API_URL: "http://api:8080/api/v1" }).apiUrl).toBe("http://api:8080/api/v1");
    expect(() => parseConfig({ ...valid, OIDC_ISSUER: "http://keycloak:8080/realms/x" })).toThrow(/OIDC_ISSUER/);
  });

  test.each(["APP_URL", "API_URL", "FILES_ORIGIN", "OIDC_ISSUER"])(
    "refuses plain HTTP for %s outside this computer",
    (name) => {
      expect(() => parseConfig({ ...valid, [name]: "http://app.example.test" })).toThrow(new RegExp(name));
      expect(() => parseConfig({ ...valid, [name]: "http://localhost:3000" })).not.toThrow();
    },
  );
});
