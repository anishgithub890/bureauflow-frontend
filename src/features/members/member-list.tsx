"use client";

import { ActionDialog } from "@/components/action-dialog";
import { LinkList } from "@/components/link-list";
import { ListRow } from "@/components/list";
import { Button } from "@/components/ui/button";
import type { components } from "@/generated/api";
import { describeRoles } from "@/lib/roles";
import { RemoveForm } from "./remove-form";
import { RoleForm } from "./role-form";

type Member = components["schemas"]["Member"];
type ActionsProps = Readonly<{ organizationId: string; member: Member }>;

function MemberActions({ organizationId, member: { id, user, roles } }: ActionsProps) {
  const name = user.display_name;
  return (
    <>
      <ActionDialog
        trigger={
          <Button variant="outline" size="sm">
            Change roles <span className="sr-only">of {name}</span>
          </Button>
        }
        title={`Change roles of ${name}`}
        description="The new roles apply at once. The menu of this person follows within a minute."
      >
        {(close) => <RoleForm organizationId={organizationId} memberId={id} roles={roles} onSaved={close} />}
      </ActionDialog>
      <ActionDialog
        trigger={
          <Button variant="outline" size="sm">
            Remove access <span className="sr-only">of {name}</span>
          </Button>
        }
        title={`Remove access of ${name}?`}
        description={`${name} loses access at once, with all roles and project assignments. To let them back in, you must invite them again.`}
      >
        {(close) => <RemoveForm organizationId={organizationId} memberId={id} onSaved={close} />}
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
