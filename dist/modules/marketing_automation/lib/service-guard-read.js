import { readCapabilities } from "./capabilities.js";
import { SALES_ORDERS, SALES_RETURNS, WARRANTY_CLAIMS } from "./external/tables.js";
const CLOSED_RETURN = new Set(['closed', 'completed', 'cancelled', 'canceled', 'refunded', 'rejected']);
const CLOSED_CLAIM = new Set(['closed', 'resolved', 'cancelled', 'canceled', 'rejected', 'completed']);
export async function loadOpenServiceCases(em, scope, subjectEntityId) {
    const capabilities = await readCapabilities(em);
    const cases = [];
    if (capabilities.sales) {
        try {
            const rows = await em.execute(`select r.id, r.return_number, r.status, r.created_at
           from ${SALES_RETURNS} r
           join ${SALES_ORDERS} o on o.id = r.order_id
          where r.tenant_id = ? and r.organization_id = ? and r.deleted_at is null
            and o.customer_entity_id = ?`, [scope.tenantId, scope.organizationId, subjectEntityId]);
            for (const row of rows) {
                const status = (row.status ?? '').toLowerCase();
                if (CLOSED_RETURN.has(status))
                    continue;
                cases.push({
                    kind: 'return',
                    id: row.id,
                    label: row.return_number ?? row.id,
                    openedAt: new Date(row.created_at).toISOString(),
                    href: `/backend/sales/returns/${row.id}`,
                });
            }
        }
        catch {
            // Table missing mid-request: treat as no open returns.
        }
    }
    if (capabilities.warranty_claims) {
        try {
            const rows = await em.execute(`select id, claim_number, status, created_at from ${WARRANTY_CLAIMS}
          where tenant_id = ? and organization_id = ? and deleted_at is null
            and customer_id = ?`, [scope.tenantId, scope.organizationId, subjectEntityId]);
            for (const row of rows) {
                const status = (row.status ?? '').toLowerCase();
                if (CLOSED_CLAIM.has(status))
                    continue;
                cases.push({
                    kind: 'warranty',
                    id: row.id,
                    label: row.claim_number ?? row.id,
                    openedAt: new Date(row.created_at).toISOString(),
                    href: `/backend/warranty-claims/${row.id}`,
                });
            }
        }
        catch {
            // Same soft-fail as returns.
        }
    }
    return cases;
}
export async function countServiceGuardSubjects(em, scope) {
    const capabilities = await readCapabilities(em);
    const ids = new Set();
    if (capabilities.sales) {
        try {
            const rows = await em.execute(`select o.customer_entity_id, r.status
           from ${SALES_RETURNS} r
           join ${SALES_ORDERS} o on o.id = r.order_id
          where r.tenant_id = ? and r.organization_id = ? and r.deleted_at is null`, [scope.tenantId, scope.organizationId]);
            for (const row of rows) {
                const status = (row.status ?? '').toLowerCase();
                if (CLOSED_RETURN.has(status) || !row.customer_entity_id)
                    continue;
                ids.add(row.customer_entity_id);
            }
        }
        catch {
            // Soft-fail when sales is mid-migrate.
        }
    }
    if (capabilities.warranty_claims) {
        try {
            const rows = await em.execute(`select customer_id, status from ${WARRANTY_CLAIMS}
          where tenant_id = ? and organization_id = ? and deleted_at is null`, [scope.tenantId, scope.organizationId]);
            for (const row of rows) {
                const status = (row.status ?? '').toLowerCase();
                if (CLOSED_CLAIM.has(status) || !row.customer_id)
                    continue;
                ids.add(row.customer_id);
            }
        }
        catch {
            // Soft-fail when warranty claims is mid-migrate.
        }
    }
    return ids.size;
}
