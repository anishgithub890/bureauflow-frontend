import type { Metadata } from "next";
import { Details } from "@/components/details";
import { Page } from "@/components/page";
import { EditCompanyDetails } from "@/features/company/edit-company-details";
import { SECTIONS } from "@/lib/sections";
import { loadForPage, requireOrganization, requireSection } from "@/server/page-access";

export const metadata: Metadata = { title: SECTIONS.company.label };

const MISSING = "Not entered yet";

export default async function CompanyPage({ params }: PageProps<"/o/[organization]/company">) {
  const { id } = await requireOrganization((await params).organization);
  await requireSection(id, "company");
  const details = await loadForPage((api) => api.loadOrganizationDetails(id));
  return (
    <Page
      title={SECTIONS.company.label}
      intro={SECTIONS.company.description}
      actions={<EditCompanyDetails details={details} />}
    >
      <Details
        items={[
          { label: "Name on orders", value: details.legal_name || details.name },
          { label: "Address", value: details.address || MISSING },
          { label: "Tax number", value: details.tax_number || MISSING },
        ]}
      />
    </Page>
  );
}
