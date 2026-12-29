import { render, screen } from "@testing-library/react";
import { expect, test } from "vitest";
import { LinkList, LinkRow } from "@/components/link-list";
import { EmptyState, ListPages } from "@/components/list";
import { Page, PageSection } from "@/components/page";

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

test.each([
  [true, null, []],
  [true, "a+b", ["Next page /p?cursor=a%2Bb"]],
  [false, "c", ["First page /p", "Next page /p?cursor=c"]],
])("page links (first: %s, next: %s)", (isFirst, nextCursor, expected) => {
  render(<ListPages path="/p" isFirst={isFirst} nextCursor={nextCursor} />);
  const links = screen.queryAllByRole("link").map((link) => `${link.textContent} ${link.getAttribute("href")}`);
  expect(links).toEqual(expected);
});

test("a page can lead back and has titled parts", () => {
  render(
    <Page title="Tower" back={{ href: "/projects", label: "Projects" }}>
      <PageSection title="Sites" intro="Places">
        <EmptyState>None yet</EmptyState>
      </PageSection>
    </Page>,
  );
  expect(screen.getByRole("link", { name: "Projects" })).toHaveAttribute("href", "/projects");
  expect(screen.getByRole("heading", { level: 2, name: "Sites" })).toBeVisible();
  for (const text of ["Places", "None yet"]) expect(screen.getByText(text)).toBeVisible();
});
