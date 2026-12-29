import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Page } from "@/components/page";
import { isSectionKey, SECTIONS } from "@/lib/sections";
import { requireOrganization, requireSection } from "@/server/page-access";

type Props = PageProps<"/o/[organization]/[section]">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { section } = await params;
  return { title: isSectionKey(section) ? SECTIONS[section].label : "Page not found" };
}

/** Stands in for sections that later slices build. Each gets its own folder, which replaces this page. */
export default async function SectionPage({ params }: Props) {
  const { organization: slug, section } = await params;
  if (!isSectionKey(section)) notFound();
  const organization = await requireOrganization(slug);
  await requireSection(organization.id, section);
  return (
    <Page title={SECTIONS[section].label} intro={SECTIONS[section].description}>
      <p>This page is not built yet.</p>
    </Page>
  );
}
