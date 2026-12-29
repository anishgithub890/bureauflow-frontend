import { render, screen } from "@testing-library/react";
import { expect, test } from "vitest";
import { LinkList, LinkRow } from "@/components/link-list";
import { Page } from "@/components/page";

test("a page shows its title, explanation, actions and content", () => {
  render(
    <Page title="Projects" intro="All projects" actions={<button>Add</button>}>
      <p>Content</p>
    </Page>,
  );
  expect(screen.getByRole("heading", { level: 1, name: "Projects" })).toBeVisible();
  for (const text of ["All projects", "Add", "Content"]) expect(screen.getByText(text)).toBeVisible();
});

test.each([true, false])("a row links to its page (full load: %s)", (isFullLoad) => {
  render(
    <LinkList>
      <LinkRow href="/o/acme/projects" title="Projects" description="See projects" isFullLoad={isFullLoad} />
    </LinkList>,
  );
  expect(screen.getByRole("link", { name: "Projects See projects" })).toHaveAttribute("href", "/o/acme/projects");
});
