import type { Metadata } from "next";
import { LinkList } from "@/components/link-list";
import { ListRow } from "@/components/list";
import { Page, PageSection } from "@/components/page";
import { EditApprovalRule } from "@/features/approvals/edit-approval-rule";
import { RULE_SUBJECTS } from "@/features/approvals/rule-subjects";
import { ROLES } from "@/lib/roles";
import { SECTIONS } from "@/lib/sections";
import { loadForPage, requireOrganization, requireSection } from "@/server/page-access";

export const metadata: Metadata = { title: SECTIONS["approval-rules"].label };

export default async function ApprovalRulesPage({ params }: PageProps<"/o/[organization]/approval-rules">) {
  const { id } = await requireOrganization((await params).organization);
  await requireSection(id, "approval-rules");
  const workflows = await loadForPage((api) => api.listWorkflows(id));
  return (
    <Page
      title={SECTIONS["approval-rules"].label}
      intro="Every step needs someone other than the person who asked. A project manager decides only for assigned projects."
    >
      {workflows.map((workflow) => {
        const subject = RULE_SUBJECTS[workflow.subject_type];
        return (
          <PageSection
            key={workflow.id}
            title={subject.charAt(0).toUpperCase() + subject.slice(1)}
            actions={<EditApprovalRule organizationId={id} workflow={workflow} />}
          >
            <LinkList>
              {workflow.steps.map((step, index) => (
                <ListRow
                  key={`${index}-${step.name}`}
                  title={`${index + 1}. ${step.name}`}
                  description={ROLES[step.role].label}
                />
              ))}
            </LinkList>
          </PageSection>
        );
      })}
    </Page>
  );
}
