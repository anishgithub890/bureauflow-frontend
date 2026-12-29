import "server-only";
import type { Client } from "openapi-fetch";
import type { operations, paths } from "@/generated/api";
import type { DocumentKind } from "@/lib/documents";
import { bodyOf, organizationHeader, pageOf } from "./answers";

type AuditFilters = NonNullable<operations["listAuditLogs"]["parameters"]["query"]>;

/** Reads of what happened: files, comments, histories, notifications, figures and the audit log. */
export function createActivityReads(client: Client<paths>) {
  const document = (organizationId: string, id: string) => ({ ...organizationHeader(organizationId), path: { id } });

  const listComments = async (organizationId: string, kind: DocumentKind, id: string) => {
    const path = `/${kind}/{id}/comments` as const;
    return pageOf(path, await client.GET(path, { params: document(organizationId, id) }));
  };

  const listTimeline = async (organizationId: string, kind: DocumentKind, id: string) => {
    const path = `/${kind}/{id}/timeline` as const;
    return pageOf(path, await client.GET(path, { params: document(organizationId, id) }));
  };

  const listAttachments = async (organizationId: string, kind: DocumentKind | "receipts", id: string) => {
    const path = `/${kind}/{id}/attachments` as const;
    const params = { ...document(organizationId, id), query: { limit: 100 } };
    return pageOf(path, await client.GET(path, { params })).items;
  };

  const listNotifications = async (organizationId: string, cursor?: string) => {
    const params = { ...organizationHeader(organizationId), query: { cursor } };
    const body = bodyOf("/notifications", await client.GET("/notifications", { params }));
    const { next_cursor: nextCursor, unread_count: unreadCount } = body.meta;
    return { items: body.data, nextCursor: nextCursor ?? null, unreadCount };
  };

  const loadDashboard = async (organizationId: string) => {
    const params = organizationHeader(organizationId);
    return bodyOf("/dashboard/summary", await client.GET("/dashboard/summary", { params })).data;
  };

  const loadSpendReport = async (organizationId: string, projectId?: string) => {
    const params = { ...organizationHeader(organizationId), query: { project_id: projectId } };
    return bodyOf("/reports/spend", await client.GET("/reports/spend", { params })).data;
  };

  const loadOverdueReport = async (organizationId: string, projectId?: string) => {
    const params = { ...organizationHeader(organizationId), query: { project_id: projectId } };
    return bodyOf("/reports/overdue", await client.GET("/reports/overdue", { params })).data;
  };

  const listAuditLogs = async (organizationId: string, query: AuditFilters) => {
    const params = { ...organizationHeader(organizationId), query };
    return pageOf("/audit-logs", await client.GET("/audit-logs", { params }));
  };

  return {
    listComments,
    listTimeline,
    listAttachments,
    listNotifications,
    loadDashboard,
    loadSpendReport,
    loadOverdueReport,
    listAuditLogs,
  };
}
