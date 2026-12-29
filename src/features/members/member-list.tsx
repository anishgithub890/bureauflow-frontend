"use client";

import { ActionDialog, ConfirmForm } from "@/components/action-dialog";
import { LinkList } from "@/components/link-list";
import { ListRow } from "@/components/list";
import { RowButton } from "@/components/row-button";
import type { components } from "@/generated/api";
import { browserApi, dataOf, inOrganization } from "@/lib/browser-api";
import { describeRoles } from "@/lib/roles";
import { RoleForm } from "./role-form";

type Member = components["schemas"]["Member"];
type ActionsProps = Readonly<{ organizationId: string; member: Member }>;

function MemberActions({ organizationId, member: { id, user, roles } }: ActionsProps) {
  const name = user.display_name;
  const removeAccess = () => {
    const params = { ...inOrganization(organizationId), path: { id } };
    return dataOf(browserApi().POST("/members/{id}/revoke", { params }));
  };
  return (
    <>
      <ActionDialog
        trigger={<RowButton action="Change roles" subject={`of ${name}`} />}
        title={`Change roles of ${name}`}
        description="The new roles apply at once."
      >
        {(close) => <RoleForm organizationId={organizationId} memberId={id} roles={roles} onSaved={close} />}
      </ActionDialog>
      <ActionDialog
        trigger={<RowButton action="Remove access" subject={`of ${name}`} />}
        title={`Remove access of ${name}?`}
        description={`${name} loses access at once, with all roles and project assignments. To let them back in, you must invite them again.`}
      >
        {(close) => <ConfirmForm action="Remove access" isDestructive confirm={removeAccess} onSaved={close} />}
      </ActionDialog>
    </>
  );
}

type Props = Readonly<{ organizationId: string; ownUserId: string; members: readonly Member[] }>;

/** Everyone in the organization. Nobody can change their own access, so the own row has no buttons. */
export function MemberList({ organizationId, ownUserId, members }: Props) {
  return (
    <LinkList>
      {members.map((member) => {
        const isSelf = member.user.id === ownUserId;
        const hasAccess = member.status === "ACTIVE";
        return (
          <ListRow
            key={member.id}
            title={isSelf ? `${member.user.display_name} (you)` : member.user.display_name}
            description={
              <>
                <p>{member.email}</p>
                <p>{hasAccess ? describeRoles(member.roles) : "No access"}</p>
              </>
            }
            actions={hasAccess && !isSelf && <MemberActions organizationId={organizationId} member={member} />}
          />
        );
      })}
    </LinkList>
  );
}
