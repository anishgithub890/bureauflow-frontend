import { spawn, type ChildProcess } from "node:child_process";
import { createServer, type AddressInfo, type Server } from "node:net";
import { afterEach, expect, test, vi } from "vitest";

const running: { child?: ChildProcess; server?: Server } = {};
afterEach(() => {
  running.child?.kill();
  running.server?.close();
});

const listen = (server: Server) =>
  new Promise<number>((resolve) =>
    server.listen(0, "127.0.0.1", () => resolve((server.address() as AddressInfo).port)),
  );

test("passes requests for localhost on to Keycloak", async () => {
  const keycloak = createServer((socket) => {
    socket.once("data", () => socket.end("HTTP/1.1 200 OK\r\nContent-Length: 5\r\nConnection: close\r\n\r\nlogin"));
  });
  const target = await listen(keycloak);
  const spare = createServer();
  const port = await listen(spare);
  await new Promise((resolve) => spare.close(resolve));

  running.server = keycloak;
  running.child = spawn(process.execPath, ["scripts/forward-login.mjs"], {
    env: { ...process.env, LOGIN_PORT: String(port), LOGIN_TARGET: `127.0.0.1:${target}` },
  });

  await vi.waitFor(async () => expect(await (await fetch(`http://localhost:${port}/`)).text()).toBe("login"), {
    timeout: 5000,
  });
});
