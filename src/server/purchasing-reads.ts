import "server-only";
import type { Client } from "openapi-fetch";
import type { operations, paths } from "@/generated/api";
import { bodyOf, everyItem, LARGEST_PAGE, organizationHeader, pageOf } from "./answers";

type Filters<Operation extends keyof operations> = NonNullable<operations[Operation]["parameters"]["query"]>;

/** Reads of the documents that make up a purchase, from budget to payment. */
export function createPurchasingReads(client: Client<paths>) {
  const inOrganization = organizationHeader;
  const document = (organizationId: string, id: string) => ({ ...inOrganization(organizationId), path: { id } });

  const listBudgets = async (organizationId: string, query: Filters<"listBudgets"> = {}) =>
    pageOf("/budgets", await client.GET("/budgets", { params: { ...inOrganization(organizationId), query } }));

  /** The API has no address for a single budget, so this looks through the list. */
  const findBudget = async (organizationId: string, id: string) => {
    const pages = everyItem((cursor) => listBudgets(organizationId, { cursor, limit: LARGEST_PAGE }));
    for await (const budget of pages) if (budget.id === id) return budget;
    return null;
  };

  const listBudgetAdjustments = async (organizationId: string, id: string, cursor?: string) => {
    const params = { ...document(organizationId, id), query: { cursor } };
    return pageOf("/budgets/{id}/adjustments", await client.GET("/budgets/{id}/adjustments", { params }));
  };

  const listBudgetMovements = async (organizationId: string, id: string, cursor?: string) => {
    const params = { ...document(organizationId, id), query: { cursor } };
    return pageOf("/budgets/{id}/movements", await client.GET("/budgets/{id}/movements", { params }));
  };

  const listRequisitions = async (organizationId: string, query: Filters<"listRequisitions">) => {
    const params = { ...inOrganization(organizationId), query };
    return pageOf("/requisitions", await client.GET("/requisitions", { params }));
  };

  const loadRequisition = async (organizationId: string, id: string) => {
    const params = document(organizationId, id);
    return bodyOf("/requisitions/{id}", await client.GET("/requisitions/{id}", { params })).data;
  };

  const listWorkflows = async (organizationId: string) => {
    const params = inOrganization(organizationId);
    return bodyOf("/workflows", await client.GET("/workflows", { params })).data;
  };

  const listApprovalTasks = async (organizationId: string, query: Filters<"listApprovalTasks">) => {
    const params = { ...inOrganization(organizationId), query };
    return pageOf("/approval-tasks", await client.GET("/approval-tasks", { params }));
  };

  const listSuppliers = async (organizationId: string, query: Filters<"listSuppliers"> = {}) => {
    const params = { ...inOrganization(organizationId), query };
    return pageOf("/suppliers", await client.GET("/suppliers", { params }));
  };

  const listActiveSuppliers = (organizationId: string) =>
    Array.fromAsync(
      everyItem((cursor) => listSuppliers(organizationId, { cursor, limit: LARGEST_PAGE, is_active: true })),
    );

  const loadSupplier = async (organizationId: string, id: string) => {
    const params = document(organizationId, id);
    return bodyOf("/suppliers/{id}", await client.GET("/suppliers/{id}", { params })).data;
  };

  const listQuotations = (organizationId: string, requisitionId: string) =>
    Array.fromAsync(
      everyItem(async (cursor) => {
        const params = { ...document(organizationId, requisitionId), query: { cursor, limit: LARGEST_PAGE } };
        const path = "/requisitions/{id}/quotations";
        return pageOf(path, await client.GET(path, { params }));
      }),
    );

  const loadQuotation = async (organizationId: string, id: string) => {
    const params = document(organizationId, id);
    return bodyOf("/quotations/{id}", await client.GET("/quotations/{id}", { params })).data;
  };

  const listOrders = async (organizationId: string, query: Filters<"listPurchaseOrders">) => {
    const params = { ...inOrganization(organizationId), query };
    return pageOf("/purchase-orders", await client.GET("/purchase-orders", { params }));
  };

  const loadOrder = async (organizationId: string, id: string) => {
    const params = document(organizationId, id);
    return bodyOf("/purchase-orders/{id}", await client.GET("/purchase-orders/{id}", { params })).data;
  };

  const listReceipts = (organizationId: string, orderId: string) =>
    Array.fromAsync(
      everyItem(async (cursor) => {
        const params = { ...document(organizationId, orderId), query: { cursor, limit: LARGEST_PAGE } };
        const path = "/purchase-orders/{id}/receipts";
        return pageOf(path, await client.GET(path, { params }));
      }),
    );

  const loadReceipt = async (organizationId: string, id: string) => {
    const params = document(organizationId, id);
    return bodyOf("/receipts/{id}", await client.GET("/receipts/{id}", { params })).data;
  };

  const listInvoices = async (organizationId: string, query: Filters<"listInvoices">) => {
    const params = { ...inOrganization(organizationId), query };
    return pageOf("/invoices", await client.GET("/invoices", { params }));
  };

  const loadInvoice = async (organizationId: string, id: string) => {
    const params = document(organizationId, id);
    return bodyOf("/invoices/{id}", await client.GET("/invoices/{id}", { params })).data;
  };

  const listPayments = (organizationId: string, invoiceId: string) =>
    Array.fromAsync(
      everyItem(async (cursor) => {
        const params = { ...document(organizationId, invoiceId), query: { cursor, limit: LARGEST_PAGE } };
        const path = "/invoices/{id}/payments";
        return pageOf(path, await client.GET(path, { params }));
      }),
    );

  return {
    listBudgets,
    findBudget,
    listBudgetAdjustments,
    listBudgetMovements,
    listRequisitions,
    loadRequisition,
    listWorkflows,
    listApprovalTasks,
    listSuppliers,
    listActiveSuppliers,
    loadSupplier,
    listQuotations,
    loadQuotation,
    listOrders,
    loadOrder,
    listReceipts,
    loadReceipt,
    listInvoices,
    loadInvoice,
    listPayments,
  };
}
