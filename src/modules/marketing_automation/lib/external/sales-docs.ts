import type { EntityManager } from '@mikro-orm/postgresql'
import { PLACED_ORDER_LINE_FILTER_SQL_ALIASED } from '../order-filter.js'
import {
  CATALOG_PRODUCT_VARIANT_PRICES,
  CATALOG_PRODUCT_VARIANTS,
  CATALOG_PRODUCTS,
  CUSTOMER_PERSON_COMPANY_LINKS,
  SALES_INVOICES,
  SALES_ORDER_LINES,
  SALES_ORDERS,
  SALES_QUOTE_LINES,
  SALES_QUOTES,
  SALES_SHIPMENTS,
  SALES_ORDER_RECURRENCES,
  SALES_CREDIT_MEMOS,
  SALES_PAYMENTS,
} from './tables.js'

export type Scope = { tenantId: string; organizationId: string }

export type OverdueInvoiceRow = {
  invoice_id: string
  invoice_number: string
  due_date: Date | string
  outstanding_amount: string
  currency_code: string
  order_id: string | null
  customer_entity_id: string | null
}

export async function loadOverdueInvoices(
  em: EntityManager,
  scope: Scope,
  now: Date,
): Promise<{ linked: OverdueInvoiceRow[]; unlinked: number }> {
  const rows = await em.execute<OverdueInvoiceRow[]>(
    `select i.id as invoice_id, i.invoice_number, i.due_date, i.outstanding_amount, i.currency_code,
            i.order_id, o.customer_entity_id
       from ${SALES_INVOICES} i
       left join ${SALES_ORDERS} o
         on o.id = i.order_id
        and o.tenant_id = i.tenant_id
        and o.organization_id = i.organization_id
      where i.tenant_id = ? and i.organization_id = ?
        and i.deleted_at is null
        and i.outstanding_amount::numeric > 0
        and i.due_date is not null
        and i.due_date < ?`,
    [scope.tenantId, scope.organizationId, now],
  )
  const linked = rows.filter((row) => row.order_id && row.customer_entity_id)
  return { linked, unlinked: rows.length - linked.length }
}

export async function loadCompanyIdsForPeople(
  em: EntityManager,
  scope: Scope,
  personIds: string[],
): Promise<Map<string, string>> {
  const map = new Map<string, string>()
  if (personIds.length === 0) return map
  const placeholders = personIds.map(() => '?').join(', ')
  const rows = await em.execute<Array<{ person_entity_id: string; company_entity_id: string }>>(
    `select person_entity_id, company_entity_id
       from ${CUSTOMER_PERSON_COMPANY_LINKS}
      where tenant_id = ? and organization_id = ?
        and deleted_at is null
        and person_entity_id in (${placeholders})`,
    [scope.tenantId, scope.organizationId, ...personIds],
  )
  for (const row of rows) map.set(row.person_entity_id, row.company_entity_id)
  return map
}

export async function loadPeopleForCompanies(
  em: EntityManager,
  scope: Scope,
  companyIds: string[],
): Promise<Map<string, string[]>> {
  const map = new Map<string, string[]>()
  if (companyIds.length === 0) return map
  const placeholders = companyIds.map(() => '?').join(', ')
  const rows = await em.execute<Array<{ person_entity_id: string; company_entity_id: string }>>(
    `select person_entity_id, company_entity_id
       from ${CUSTOMER_PERSON_COMPANY_LINKS}
      where tenant_id = ? and organization_id = ?
        and deleted_at is null
        and company_entity_id in (${placeholders})`,
    [scope.tenantId, scope.organizationId, ...companyIds],
  )
  for (const row of rows) {
    const list = map.get(row.company_entity_id) ?? []
    list.push(row.person_entity_id)
    map.set(row.company_entity_id, list)
  }
  return map
}

export async function loadOpenQuotesForCustomers(
  em: EntityManager,
  scope: Scope,
  customerIds: string[],
): Promise<Array<Record<string, unknown>>> {
  if (customerIds.length === 0) return []
  const placeholders = customerIds.map(() => '?').join(', ')
  return em.execute(
    `select q.id, q.quote_number, q.status, q.customer_entity_id, q.valid_until, q.converted_order_id,
            q.acceptance_token, q.grand_total_net_amount, q.grand_total_gross_amount, q.currency_code
       from ${SALES_QUOTES} q
      where q.tenant_id = ? and q.organization_id = ?
        and q.deleted_at is null
        and q.converted_order_id is null
        and q.customer_entity_id in (${placeholders})
      order by q.valid_until asc nulls last, q.id asc`,
    [scope.tenantId, scope.organizationId, ...customerIds],
  )
}

export async function loadQuoteLines(
  em: EntityManager,
  scope: Scope,
  quoteId: string,
): Promise<Array<Record<string, unknown>>> {
  return em.execute(
    `select l.id, l.name, l.quantity, l.grand_total_net_amount
       from ${SALES_QUOTE_LINES} l
      where l.tenant_id = ? and l.organization_id = ? and l.quote_id = ?
      order by l.id asc
      limit 20`,
    [scope.tenantId, scope.organizationId, quoteId],
  )
}

export async function loadLatestInvoiceForCustomers(
  em: EntityManager,
  scope: Scope,
  customerIds: string[],
): Promise<Array<Record<string, unknown>>> {
  if (customerIds.length === 0) return []
  const placeholders = customerIds.map(() => '?').join(', ')
  return em.execute(
    `select i.id, i.invoice_number, i.due_date, i.outstanding_amount, i.currency_code, i.status, o.customer_entity_id
       from ${SALES_INVOICES} i
       join ${SALES_ORDERS} o on o.id = i.order_id
      where i.tenant_id = ? and i.organization_id = ?
        and i.deleted_at is null
        and o.customer_entity_id in (${placeholders})
      order by i.due_date desc nulls last, i.id desc`,
    [scope.tenantId, scope.organizationId, ...customerIds],
  )
}

export async function loadLatestShipmentsForCustomers(
  em: EntityManager,
  scope: Scope,
  customerIds: string[],
): Promise<Array<Record<string, unknown>>> {
  if (customerIds.length === 0) return []
  const placeholders = customerIds.map(() => '?').join(', ')
  return em.execute(
    `select s.id, s.carrier_name, s.tracking_numbers, s.status, s.shipped_at, s.delivered_at, o.customer_entity_id
       from ${SALES_SHIPMENTS} s
       join ${SALES_ORDERS} o on o.id = s.order_id
      where s.tenant_id = ? and s.organization_id = ?
        and o.customer_entity_id in (${placeholders})
      order by s.shipped_at desc nulls last, s.id desc`,
    [scope.tenantId, scope.organizationId, ...customerIds],
  )
}

export async function loadRecurrencesForCustomers(
  em: EntityManager,
  scope: Scope,
  customerIds: string[],
): Promise<Array<Record<string, unknown>>> {
  if (customerIds.length === 0) return []
  const placeholders = customerIds.map(() => '?').join(', ')
  return em.execute(
    `select r.id, r.order_id, r.frequency, r.next_invoice_on, r.status, r.cancel_requested_at, r.cancel_effective_on,
            o.customer_entity_id, o.grand_total_gross_amount, o.currency_code
       from ${SALES_ORDER_RECURRENCES} r
       join ${SALES_ORDERS} o on o.id = r.order_id
      where r.tenant_id = ? and r.organization_id = ?
        and o.customer_entity_id in (${placeholders})
      order by r.next_invoice_on asc, r.id asc`,
    [scope.tenantId, scope.organizationId, ...customerIds],
  )
}

export async function loadCatalogSku(
  em: EntityManager,
  scope: Scope,
  productId: string,
): Promise<Record<string, unknown> | null> {
  const rows = await em.execute<Array<Record<string, unknown>>>(
    `select p.id, p.name, v.id as variant_id, pr.gross_amount, pr.currency_code
       from ${CATALOG_PRODUCTS} p
       left join ${CATALOG_PRODUCT_VARIANTS} v on v.product_id = p.id
       left join ${CATALOG_PRODUCT_VARIANT_PRICES} pr on pr.variant_id = v.id
      where p.tenant_id = ? and p.organization_id = ? and p.id = ?
      limit 1`,
    [scope.tenantId, scope.organizationId, productId],
  )
  return rows[0] ?? null
}

export async function loadRecentSettlements(
  em: EntityManager,
  scope: Scope,
  since: Date,
): Promise<Array<{ order_id: string | null }>> {
  const payments = await em.execute<Array<{ order_id: string | null }>>(
    `select p.order_id
       from ${SALES_PAYMENTS} p
      where p.tenant_id = ? and p.organization_id = ?
        and p.created_at >= ?`,
    [scope.tenantId, scope.organizationId, since],
  )
  const credits = await em.execute<Array<{ order_id: string | null }>>(
    `select c.order_id
       from ${SALES_CREDIT_MEMOS} c
      where c.tenant_id = ? and c.organization_id = ?
        and c.created_at >= ?`,
    [scope.tenantId, scope.organizationId, since],
  )
  return [...payments, ...credits]
}

export async function loadDueRecurrences(
  em: EntityManager,
  scope: Scope,
  now: Date,
  withinDays: number,
): Promise<Array<{ id: string; customer_entity_id: string; next_invoice_on: string; frequency: string; cancel_requested_at: Date | string | null }>> {
  const horizon = new Date(now.getTime() + withinDays * 86_400_000).toISOString().slice(0, 10)
  return em.execute(
    `select r.id, o.customer_entity_id, r.next_invoice_on, r.frequency, r.cancel_requested_at
       from ${SALES_ORDER_RECURRENCES} r
       join ${SALES_ORDERS} o on o.id = r.order_id
      where r.tenant_id = ? and r.organization_id = ?
        and o.customer_entity_id is not null
        and (
          (r.cancel_requested_at is not null)
          or (r.next_invoice_on <= ?)
        )
      order by r.next_invoice_on asc, r.id asc
      limit 500`,
    [scope.tenantId, scope.organizationId, horizon],
  )
}

export async function loadOrderLinesForRecurrence(
  em: EntityManager,
  scope: Scope,
  orderId: string,
): Promise<Array<Record<string, unknown>>> {
  return em.execute(
    `select l.name, l.quantity
       from ${SALES_ORDER_LINES} l
      where l.tenant_id = ? and l.organization_id = ? and l.order_id = ?
        and ${PLACED_ORDER_LINE_FILTER_SQL_ALIASED}
      limit 8`,
    [scope.tenantId, scope.organizationId, orderId],
  )
}
