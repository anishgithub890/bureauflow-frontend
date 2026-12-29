"use client";

import { ActionDialog, ConfirmForm } from "@/components/action-dialog";
import { LinkList } from "@/components/link-list";
import { ListRow } from "@/components/list";
import { RowButton } from "@/components/row-button";
import type { components } from "@/generated/api";
import { browserApi, dataOf, inOrganization } from "@/lib/browser-api";
import { formatDate } from "@/lib/dates";
import { describeRoles } from "@/lib/roles";

type Invitation = components["schemas"]["Invitation"] & Readonly<{ isExpired: boolean }>;
type Props = Readonly<{ organizationId: string; invitations: readonly Invitation[] }>;

/** People who were invited but have not joined yet. */
export function InvitationList({ organizationId, invitations }: Props) {
  const withdraw = (id: string) => () => {
    const params = { ...inOrganization(organizationId), path: { id } };
    return dataOf(browserApi().POST("/invitations/{id}/revoke", { params }));
  };
  return (
    <LinkList>
      {invitations.map(({ id, email, roles, invited_by: inviter, expires_at: expiresAt, isExpired }) => (
        <ListRow
          key={id}
          title={email}
          description={
            <>
              <p>{describeRoles(roles)}</p>
              <p>
                {`Invited by ${inviter.display_name}. The link ${isExpired ? "expired on" : "works until"} ${formatDate(expiresAt)}.`}
              </p>
            </>
          }
          actions={
            <ActionDialog
              trigger={<RowButton action="Withdraw" subject={`invitation of ${email}`} />}
              title={`Withdraw the invitation of ${email}?`}
              description="The link in the email stops working at once. You can invite this address again later."
            >
              {(close) => (
                <ConfirmForm action="Withdraw invitation" isDestructive confirm={withdraw(id)} onSaved={close} />
              )}
            </ActionDialog>
          }
        />
      ))}
    </LinkList>
  );
}
