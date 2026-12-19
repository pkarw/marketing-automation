import type { EntityManager } from "@mikro-orm/postgresql";
import { MarketingInvoiceGuardPolicy, MarketingInvoiceGuardState } from "../data/entities.js";
import { hasSales } from "./capabilities.js";
import { DEFAULT_INVOICE_GUARD, daysPastDue, invoiceIsOverdue, invoiceMeetsAmountThreshold, summarizeOverdue, type InvoiceGuardPolicy, type OverdueInvoiceFact, } from "./engine/invoice-guard.js";
import { loadCompanyIdsForPeople, loadOverdueInvoices, loadPeopleForCompanies, } from "./external/sales-docs.js";
import { findOneWithDecryption, findWithDecryption } from "@open-mercato/shared/lib/encryption/find";
type Scope = {
    tenantId: string;
    organizationId: string;
};
function amountOf(value: unknown): number {
    const parsed = Number.parseFloat(String(value ?? '0'));
    return Number.isFinite(parsed) ? parsed : 0;
}
export function policyFromRow(row: MarketingInvoiceGuardPolicy | null): InvoiceGuardPolicy {
    if (!row)
        return { ...DEFAULT_INVOICE_GUARD };
    return {
        enabled: row.enabled,
        graceDays: row.graceDays,
        minAmount: amountOf(row.minAmount),
        entityScope: row.entityScope,
        action: row.action,
        allowQuoteFollowup: row.allowQuoteFollowup,
    };
}
export async function loadInvoiceGuardPolicy(em: EntityManager, scope: Scope, salesChannelId?: string | null): Promise<MarketingInvoiceGuardPolicy> {
    const existing = await findOneWithDecryption(em, MarketingInvoiceGuardPolicy, {
        ...scope,
        salesChannelId: salesChannelId ?? null,
    }, undefined, scope);
    if (existing)
        return existing;
    const created = em.create(MarketingInvoiceGuardPolicy, {
        ...scope,
        salesChannelId: salesChannelId ?? null,
        enabled: DEFAULT_INVOICE_GUARD.enabled,
        graceDays: DEFAULT_INVOICE_GUARD.graceDays,
        minAmount: String(DEFAULT_INVOICE_GUARD.minAmount),
        entityScope: DEFAULT_INVOICE_GUARD.entityScope,
        action: DEFAULT_INVOICE_GUARD.action,
        allowQuoteFollowup: DEFAULT_INVOICE_GUARD.allowQuoteFollowup,
    });
    em.persist(created);
    await em.flush();
    return created;
}
export async function saveInvoiceGuardPolicy(em: EntityManager, scope: Scope, patch: Partial<InvoiceGuardPolicy> & {
    salesChannelId?: string | null;
}): Promise<MarketingInvoiceGuardPolicy> {
    const row = await loadInvoiceGuardPolicy(em, scope, patch.salesChannelId);
    if (typeof patch.enabled === 'boolean')
        row.enabled = patch.enabled;
    if (typeof patch.graceDays === 'number')
        row.graceDays = Math.min(90, Math.max(0, Math.round(patch.graceDays)));
    if (typeof patch.minAmount === 'number')
        row.minAmount = String(Math.max(0, patch.minAmount));
    if (patch.entityScope)
        row.entityScope = patch.entityScope;
    if (patch.action)
        row.action = patch.action;
    if (typeof patch.allowQuoteFollowup === 'boolean')
        row.allowQuoteFollowup = patch.allowQuoteFollowup;
    await em.flush();
    return row;
}
export async function sweepInvoiceGuard(em: EntityManager, scope: Scope, now: Date): Promise<{
    customers: number;
    skippedUnlinked: number;
    salesPresent: boolean;
}> {
    const policyRow = await loadInvoiceGuardPolicy(em, scope);
    if (!(await hasSales(em))) {
        policyRow.lastSweptAt = now;
        policyRow.lastSweepError = 'sales_missing';
        await em.flush();
        return { customers: 0, skippedUnlinked: 0, salesPresent: false };
    }
    const policy = policyFromRow(policyRow);
    try {
        const { linked, unlinked } = await loadOverdueInvoices(em, scope, now);
        const overdue = linked.filter((row) => invoiceIsOverdue({
            outstandingAmount: amountOf(row.outstanding_amount),
            dueDate: row.due_date ? new Date(row.due_date) : null,
            now,
            graceDays: policy.graceDays,
        }) && invoiceMeetsAmountThreshold(amountOf(row.outstanding_amount), policy.minAmount));
        const byCustomer = new Map<string, OverdueInvoiceFact[]>();
        for (const row of overdue) {
            const customerId = row.customer_entity_id;
            if (!customerId)
                continue;
            const fact: OverdueInvoiceFact = {
                invoiceId: row.invoice_id,
                invoiceNumber: row.invoice_number,
                dueDate: new Date(row.due_date),
                outstandingAmount: amountOf(row.outstanding_amount),
                currencyCode: row.currency_code,
                outstandingBaseAmount: amountOf(row.outstanding_amount),
                daysOverdue: daysPastDue(new Date(row.due_date), now),
            };
            const list = byCustomer.get(customerId) ?? [];
            list.push(fact);
            byCustomer.set(customerId, list);
        }
        const personIds = [...byCustomer.keys()];
        const companyByPerson = policy.entityScope === 'company_and_contacts'
            ? await loadCompanyIdsForPeople(em, scope, personIds)
            : new Map<string, string>();
        const peopleByCompany = policy.entityScope === 'company_and_contacts'
            ? await loadPeopleForCompanies(em, scope, [...new Set(companyByPerson.values())])
            : new Map<string, string[]>();
        const affected = new Map<string, {
            companyId: string | null;
            invoices: OverdueInvoiceFact[];
        }>();
        for (const [personId, invoices] of byCustomer) {
            const companyId = companyByPerson.get(personId) ?? null;
            affected.set(personId, { companyId, invoices });
            if (companyId) {
                for (const sibling of peopleByCompany.get(companyId) ?? []) {
                    const current = affected.get(sibling) ?? { companyId, invoices: [] };
                    const merged = [...current.invoices];
                    for (const invoice of invoices) {
                        if (!merged.some((row) => row.invoiceId === invoice.invoiceId))
                            merged.push(invoice);
                    }
                    affected.set(sibling, { companyId, invoices: merged });
                }
            }
        }
        const existing = await findWithDecryption(em, MarketingInvoiceGuardState, scope, undefined, scope);
        const seen = new Set<string>();
        for (const [subjectEntityId, entry] of affected) {
            seen.add(subjectEntityId);
            const summary = summarizeOverdue(entry.invoices);
            let state = existing.find((row) => row.subjectEntityId === subjectEntityId);
            if (!state) {
                state = em.create(MarketingInvoiceGuardState, { ...scope, subjectEntityId });
                em.persist(state);
            }
            state.companyEntityId = entry.companyId;
            state.active = policy.enabled && summary.count > 0;
            state.overdueInvoiceCount = summary.count;
            state.totalOverdueBaseAmount = summary.totalBaseAmount.toFixed(2);
            state.invoiceSummary = entry.invoices.map((invoice) => ({
                invoiceNumber: invoice.invoiceNumber,
                daysOverdue: invoice.daysOverdue,
                outstandingBaseAmount: invoice.outstandingBaseAmount,
                currencyCode: invoice.currencyCode,
            }));
            state.lastSweptAt = now;
        }
        for (const state of existing) {
            if (!seen.has(state.subjectEntityId) && state.active) {
                state.active = false;
                state.overdueInvoiceCount = 0;
                state.totalOverdueBaseAmount = '0';
                state.invoiceSummary = [];
                state.lastSweptAt = now;
            }
        }
        policyRow.lastSweptAt = now;
        policyRow.lastSweepCustomers = [...affected.values()].filter((entry) => entry.invoices.length > 0).length;
        policyRow.skippedUnlinkedInvoices = unlinked;
        policyRow.lastSweepError = null;
        await em.flush();
        return { customers: policyRow.lastSweepCustomers, skippedUnlinked: unlinked, salesPresent: true };
    }
    catch (error) {
        policyRow.lastSweptAt = now;
        policyRow.lastSweepError = error instanceof Error ? error.message : String(error);
        await em.flush();
        throw error;
    }
}
export async function invoiceGuardStatus(em: EntityManager, scope: Scope) {
    const policy = await loadInvoiceGuardPolicy(em, scope);
    const active = await em.count(MarketingInvoiceGuardState, { ...scope, active: true });
    return {
        salesPresent: await hasSales(em),
        policy: policyFromRow(policy),
        lastSweptAt: policy.lastSweptAt?.toISOString() ?? null,
        lastSweepCustomers: policy.lastSweepCustomers,
        skippedUnlinkedInvoices: policy.skippedUnlinkedInvoices,
        lastSweepError: policy.lastSweepError ?? null,
        activeCustomers: active,
        stale: policy.lastSweptAt ? Date.now() - policy.lastSweptAt.getTime() > 60 * 60000 : true,
    };
}
export async function subjectInvoiceGuard(em: EntityManager, scope: Scope, subjectEntityId: string) {
    const state = await findOneWithDecryption(em, MarketingInvoiceGuardState, { ...scope, subjectEntityId }, undefined, scope);
    if (!state?.active)
        return { active: false, invoices: [], totalBaseAmount: 0, count: 0 };
    return {
        active: true,
        count: state.overdueInvoiceCount,
        totalBaseAmount: amountOf(state.totalOverdueBaseAmount),
        invoices: state.invoiceSummary ?? [],
        lastSweptAt: state.lastSweptAt?.toISOString() ?? null,
    };
}
export async function subjectHasActiveInvoiceGuard(em: EntityManager, scope: Scope, subjectEntityId: string): Promise<boolean> {
    const policy = await loadInvoiceGuardPolicy(em, scope);
    if (!policy.enabled)
        return false;
    const state = await findOneWithDecryption(em, MarketingInvoiceGuardState, { ...scope, subjectEntityId, active: true }, undefined, scope);
    return Boolean(state);
}
