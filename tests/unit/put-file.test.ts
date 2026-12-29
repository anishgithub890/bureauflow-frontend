// @vitest-environment jsdom
import { beforeEach, expect, test, vi } from "vitest";
import { putFile } from "@/features/files/put-file";

type Listener = (event: object) => void;

/** Plays the part of the browser's XMLHttpRequest. */
class FakeRequest {
  static last: FakeRequest;
  status = 0;
  sent: unknown;
  opened: unknown[] = [];
  listeners: Record<string, Listener> = {};
  upload = { addEventListener: (name: string, listener: Listener) => (this.listeners[`upload-${name}`] = listener) };
  constructor() {
    FakeRequest.last = this;
  }
  addEventListener(name: string, listener: Listener) {
    this.listeners[name] = listener;
  }
  open(...values: unknown[]) {
    this.opened = values;
  }
  send(body: unknown) {
    this.sent = body;
  }
}

beforeEach(() => vi.stubGlobal("XMLHttpRequest", FakeRequest));

const file = new File(["abc"], "a.pdf");

test("sends the file and reports progress", async () => {
  const onProgress = vi.fn();
  const sending = putFile("https://files.example.test/x", file, onProgress);
  const request = FakeRequest.last;
  expect(request.opened).toEqual(["PUT", "https://files.example.test/x"]);
  expect(request.sent).toBe(file);
  request.listeners["upload-progress"]!({ loaded: 1, total: 4 });
  expect(onProgress).toHaveBeenCalledWith(0.25);
  request.status = 200;
  request.listeners.load!({});
  await expect(sending).resolves.toBeUndefined();
});

test.each(["load", "error", "timeout", "abort"])("fails after %s without success", async (event) => {
  const sending = putFile("https://files.example.test/secret", file, vi.fn());
  FakeRequest.last.status = 403;
  FakeRequest.last.listeners[event]!({});
  await expect(sending).rejects.toThrow(/could not be sent/);
  await expect(sending).rejects.not.toThrow(/secret/);
});
