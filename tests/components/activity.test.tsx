import { screen, within } from "@testing-library/react";
import { beforeEach, expect, test, vi } from "vitest";
import { Comments } from "@/features/activity/comments";
import { Timeline } from "@/features/activity/timeline";
import type { Schema } from "@/lib/api-types";
import { answerWithProblem, answerWith, renderApp, renderAppAgain, send, sentRequest } from "../support/api-calls";
import { press } from "../support/dialogs";

const router = { refresh: vi.fn(), push: vi.fn() };
vi.mock("next/navigation", () => ({ useRouter: () => router }));

const author = { id: "u-1", display_name: "Bilal" };
const comment = (id: string, body: string): Schema<"Comment"> => ({
  id,
  body,
  author,
  created_at: "2027-01-01T08:00:00Z",
});
const entry = (id: string, action: string, extra: object = {}): Schema<"TimelineEntry"> => ({
  id,
  action,
  entity_type: "requisition",
  entity_id: "r-1",
  actor: author,
  created_at: "2027-01-01T08:00:00Z",
  ...extra,
});
const document = { organizationId: "org-1", kind: "requisitions", id: "r-1" } as const;

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubGlobal("fetch", send);
});

test("adds a comment and empties the field", async () => {
  answerWith({}, 201);
  const user = renderApp(<Comments {...document} items={[]} nextCursor={null} />);
  await press(user, "Add comment");
  expect(await screen.findByText("Fill this in.")).toBeVisible();
  await user.type(screen.getByLabelText("Your comment"), "<b>Please hurry</b>");
  await press(user, "Add comment");
  await vi.waitFor(() => expect(screen.getByLabelText("Your comment")).toHaveValue(""));
  expect(await sentRequest()).toMatchObject({
    call: "POST /requisitions/r-1/comments",
    isOnce: true,
    body: { body: "<b>Please hurry</b>" },
  });
  expect(router.refresh).toHaveBeenCalled();
});

test("keeps the comment if it could not be saved", async () => {
  answerWithProblem(503, "temporarily_unavailable");
  const user = renderApp(<Comments {...document} items={[]} nextCursor={null} />);
  await user.type(screen.getByLabelText("Your comment"), "Hello");
  await press(user, "Add comment");
  expect(await screen.findByRole("alert")).toBeVisible();
  expect(screen.getByLabelText("Your comment")).toHaveValue("Hello");
});

test("shows text as text, loads older comments, and starts again when a new one arrives", async () => {
  send.mockResolvedValue(
    Response.json({ data: [comment("c-1", "Oldest")], meta: { next_cursor: null } }, { status: 200 }),
  );
  const { user, rerender } = renderAppAgain(
    <Comments {...document} items={[comment("c-2", "<i>Newer</i>")]} nextCursor="next" />,
  );
  expect(screen.getByText("<i>Newer</i>")).toBeVisible();
  await press(user, "Show older comments");
  expect(await screen.findByText("Oldest")).toBeVisible();
  expect(new URL(send.mock.calls[0]![0].url).search).toBe("?cursor=next");
  expect(screen.queryByRole("button", { name: "Show older comments" })).toBeNull();

  rerender(<Comments {...document} items={[comment("c-3", "Newest")]} nextCursor="other" />);
  expect(screen.queryByText("Oldest")).toBeNull();
  expect(screen.getByRole("button", { name: "Show older comments" })).toBeVisible();
});

test("tells the history in plain words, also for something it does not know", () => {
  renderApp(
    <Timeline
      {...document}
      nextCursor={null}
      items={[
        entry("1", "requisition.submit"),
        entry("2", "approval_task.decide", { step: "Finance", decision: "REJECTED", reason: "Too expensive" }),
        entry("3", "attachment.upload", { file_name: "offer.pdf" }),
        entry("5", "attachment.reject", { file_name: "fake.pdf", reason: "WRONG_TYPE" }),
        entry("4", "robot.dance", { actor: undefined }),
      ]}
    />,
  );
  const rows = within(screen.getByRole("list", { name: "History" }))
    .getAllByRole("listitem")
    .map((item) => item.querySelector("p")!.textContent);
  expect(rows).toEqual([
    "Submitted for approval",
    "Rejected at step “Finance”: “Too expensive”",
    "File added: offer.pdf",
    "File refused: fake.pdf: its content is not what its name says",
    "Something was changed",
  ]);
  expect(screen.getByText(/BureauFlow/)).toBeVisible(); // nobody did it, so the system did
});
