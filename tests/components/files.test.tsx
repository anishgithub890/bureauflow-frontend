import { act, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { checkFile, MOST_BYTES } from "@/features/files/check-file";
import { FileList } from "@/features/files/file-list";
import { putFile } from "@/features/files/put-file";
import { UploadFiles } from "@/features/files/upload-files";
import type { Schema } from "@/lib/api-types";
import { goTo } from "@/lib/go-to";
import { answerWithProblem, renderApp, send } from "../support/api-calls";
import { press } from "../support/dialogs";

const router = { refresh: vi.fn(), push: vi.fn() };
vi.mock("next/navigation", () => ({ useRouter: () => router }));
vi.mock("@/lib/go-to", () => ({ goTo: vi.fn() }));
vi.mock("@/features/files/put-file", { spy: true });

const attachment = (extra: Partial<Schema<"Attachment">> = {}): Schema<"Attachment"> => ({
  id: "f-1",
  subject_type: "INVOICE",
  subject_id: "i-1",
  file_name: "invoice.pdf",
  size_bytes: 2048,
  state: "CLEAN",
  uploaded_by: { id: "u-1", display_name: "Bilal" },
  created_at: "2027-01-01T08:00:00Z",
  ...extra,
});
const pdf = (name = "invoice.pdf") => new File(["%PDF-1"], name, { type: "application/pdf" });
const subject = { organizationId: "org-1", type: "INVOICE", id: "i-1" } as const;
const calls = () => send.mock.calls.map(([request]) => `${request.method} ${new URL(request.url).pathname}`);

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubGlobal("fetch", send);
});
afterEach(() => vi.useRealTimers());

test.each([
  ["scan.PDF", 10, undefined],
  ["photo.jpeg", MOST_BYTES, undefined],
  ["notes.docx", 10, /PDF, JPEG and PNG/],
  ["empty.png", 0, /empty/],
  ["huge.png", MOST_BYTES + 1, /10 MB/],
  [`${"a".repeat(200)}.pdf`, 10, /name is too long/],
])("checks %s before the upload (%#)", (name, size, problem) => {
  const result = checkFile({ name, size });
  if (problem) expect(result).toMatch(problem);
  else expect(result).toBeUndefined();
});

describe("UploadFiles", () => {
  const show = () => renderApp(<UploadFiles {...subject} />);
  const choose = (user: ReturnType<typeof show>, ...files: File[]) =>
    user.upload(screen.getByLabelText("Add files"), files);

  test("announces the file, sends it to the storage, then asks for the check", async () => {
    vi.mocked(putFile).mockImplementation(async (_url, _file, onProgress) => onProgress(0.4));
    send.mockImplementation(async () =>
      Response.json({
        data: { attachment: attachment(), upload: { url: "https://files.example.test/x?sig=1", expires_at: "" } },
      }),
    );
    const user = show();
    expect(screen.getByText(/cannot be changed or removed/)).toBeVisible();
    await choose(user, pdf(), pdf("second.pdf"));
    await vi.waitFor(() => expect(router.refresh).toHaveBeenCalledTimes(2));
    expect(calls()).toEqual([
      "POST /api/bff/attachments/initiate",
      "POST /api/bff/attachments/f-1/complete",
      "POST /api/bff/attachments/initiate",
      "POST /api/bff/attachments/f-1/complete",
    ]);
    expect(await send.mock.calls[0]![0].clone().json()).toEqual({
      subject_type: "INVOICE",
      subject_id: "i-1",
      file_name: "invoice.pdf",
      size_bytes: 6,
    });
    expect(vi.mocked(putFile).mock.calls[0]![0]).toBe("https://files.example.test/x?sig=1");
  });

  test("shows how far it is", async () => {
    vi.mocked(putFile).mockImplementation((_url, _file, onProgress) => {
      onProgress(0.4);
      return new Promise(() => undefined);
    });
    send.mockResolvedValue(Response.json({ data: { attachment: attachment(), upload: { url: "x", expires_at: "" } } }));
    const user = show();
    await choose(user, pdf());
    const bar = await screen.findByRole("progressbar", { name: "Uploading invoice.pdf" });
    await vi.waitFor(() => expect(bar).toHaveAttribute("value", "0.4"));
    expect(screen.getByLabelText("Add files")).toBeDisabled();
  });

  test("says which file is wrong and sends nothing", async () => {
    const user = show();
    await choose(user, pdf(), new File([""], "empty.pdf"));
    expect(await screen.findByRole("alert")).toHaveTextContent("empty.pdf: The file is empty.");
    expect(send).not.toHaveBeenCalled();
  });

  test("explains a refusal of the API", async () => {
    answerWithProblem(422, "too_many", { detail: "At most 50 files." });
    const user = show();
    await choose(user, pdf());
    expect(await screen.findByRole("alert")).toHaveTextContent("At most 50 files.");
  });

  test("says what to do if the storage cannot be reached", async () => {
    vi.mocked(putFile).mockRejectedValue(new Error("network"));
    send.mockResolvedValue(Response.json({ data: { attachment: attachment(), upload: { url: "x", expires_at: "" } } }));
    const user = show();
    await choose(user, pdf());
    expect(await screen.findByRole("alert")).toHaveTextContent(/invoice.pdf/);
    expect(calls()).toHaveLength(1);
  });
});

describe("FileList", () => {
  test("opens a clean file with an address that is asked for at that moment", async () => {
    send.mockResolvedValue(Response.json({ data: { url: "https://files.example.test/y", expires_at: "" } }));
    const user = renderApp(<FileList organizationId="org-1" files={[attachment()]} />);
    expect(screen.getByText(/2 KB/)).toBeVisible();
    expect(send).not.toHaveBeenCalled();
    await press(user, "Download invoice.pdf");
    await vi.waitFor(() => expect(goTo).toHaveBeenCalledWith("https://files.example.test/y"));
    expect(calls()).toEqual(["GET /api/bff/attachments/f-1/download"]);
  });

  test.each([
    ["MALWARE", /virus/],
    ["WRONG_TYPE", /not what its name says/],
    ["UNSCANNABLE", /password/],
    ["TOO_LARGE", /too large/],
    ["MISSING", /did not arrive/],
  ] as const)("explains a refused file: %s", (reason, text) => {
    const file = attachment({ state: "REJECTED", rejection_reason: reason });
    renderApp(<FileList organizationId="org-1" files={[file]} />);
    expect(screen.getByText(text)).toBeVisible();
    expect(screen.queryByRole("button")).toBeNull();
  });

  test("waits for the virus check, more and more slowly, and gives up at some point", async () => {
    vi.useFakeTimers();
    send.mockImplementation(async () => Response.json({ data: attachment({ state: "QUARANTINED" }) }));
    renderApp(<FileList organizationId="org-1" files={[attachment({ state: "QUARANTINED" })]} />);
    expect(screen.getByText("Being checked")).toBeVisible();
    const pass = (time: number) => act(() => vi.advanceTimersByTimeAsync(time));
    await pass(10_000);
    const early = send.mock.calls.length;
    expect(early).toBeGreaterThanOrEqual(3);
    await pass(10_000);
    expect(send.mock.calls.length - early).toBeLessThan(early);
    await pass(3_600_000);
    const last = send.mock.calls.length;
    expect(last).toBeLessThan(20);
    await pass(3_600_000);
    expect(send).toHaveBeenCalledTimes(last);
  });

  test("offers the download as soon as the check is done", async () => {
    vi.useFakeTimers();
    send.mockImplementation(async () => Response.json({ data: attachment() }));
    renderApp(<FileList organizationId="org-1" files={[attachment({ state: "QUARANTINED" })]} />);
    await act(() => vi.advanceTimersByTimeAsync(5000));
    const list = within(screen.getByRole("list", { name: "Files" }));
    expect(list.getByRole("button", { name: "Download invoice.pdf" })).toBeVisible();
  });
});
