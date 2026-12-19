import type { EntityManager } from "@mikro-orm/postgresql";
import { CATALOG_PRODUCTS, CUSTOMER_USERS, PROMOTIONS, SALES_ORDERS, USER_DEVICES, WARRANTY_CLAIMS, SALES_CHANNELS, COMMUNICATION_CHANNELS, USER_TASKS, } from "./external/tables.js";
/**
 * Whether the modules this one USES but does not require are actually there.
 *
 * Asked of the DATABASE rather than of the module registry, because the precondition is the table, not the
 * registration. `to_regclass` answers the question actually being asked.
 */
export type MarketingCapabilities = {
    sales: boolean;
    catalog: boolean;
    promotions: boolean;
    cart: boolean;
    checkout: boolean;
    portal: boolean;
    attachments: boolean;
    shipping_carriers: boolean;
    warranty_claims: boolean;
    customer_groups: boolean;
    push_notifications: boolean;
    sales_channels: boolean;
    communication_channels: boolean;
    workflows: boolean;
    currencies: boolean;
    audit_logs: boolean;
    notifications: boolean;
    forms: boolean;
    wms: boolean;
};
const PROBES: Record<keyof MarketingCapabilities, string> = {
    sales: SALES_ORDERS,
    catalog: CATALOG_PRODUCTS,
    promotions: PROMOTIONS,
    cart: 'carts',
    checkout: 'checkout_transactions',
    portal: CUSTOMER_USERS,
    attachments: 'attachments',
    shipping_carriers: 'carrier_shipments',
    warranty_claims: WARRANTY_CLAIMS,
    customer_groups: 'customer_groups',
    push_notifications: USER_DEVICES,
    sales_channels: SALES_CHANNELS,
    communication_channels: COMMUNICATION_CHANNELS,
    workflows: USER_TASKS,
    currencies: 'exchange_rates',
    audit_logs: 'action_logs',
    notifications: 'notifications',
    forms: 'forms_form',
    wms: 'wms_inventory_balances',
};
let cached: MarketingCapabilities | null = null;
let inFlight: Promise<MarketingCapabilities> | null = null;
export function resetCapabilityCache(): void {
    cached = null;
    inFlight = null;
}
function emptyCapabilities(): MarketingCapabilities {
    return {
        sales: false,
        catalog: false,
        promotions: false,
        cart: false,
        checkout: false,
        portal: false,
        attachments: false,
        shipping_carriers: false,
        warranty_claims: false,
        customer_groups: false,
        push_notifications: false,
        sales_channels: false,
        communication_channels: false,
        workflows: false,
        currencies: false,
        audit_logs: false,
        notifications: false,
        forms: false,
        wms: false,
    };
}
async function probe(em: EntityManager): Promise<MarketingCapabilities> {
    const entries = Object.entries(PROBES) as [
        keyof MarketingCapabilities,
        string
    ][];
    const rows = await em.execute<Array<Record<string, boolean>>>(`select ${entries.map(([name, table]) => `to_regclass('${table}') is not null as "${name}"`).join(', ')}`);
    const row = rows?.[0] ?? {};
    const result = emptyCapabilities();
    for (const key of Object.keys(result) as Array<keyof MarketingCapabilities>) {
        result[key] = row[key] === true;
    }
    return result;
}
export async function readCapabilities(em: EntityManager): Promise<MarketingCapabilities> {
    if (cached)
        return cached;
    if (!inFlight) {
        inFlight = probe(em)
            .then((result) => {
            cached = result;
            return result;
        })
            .finally(() => {
            inFlight = null;
        });
    }
    return inFlight;
}
export async function hasSales(em: EntityManager): Promise<boolean> {
    return (await readCapabilities(em)).sales;
}
export async function hasCatalog(em: EntityManager): Promise<boolean> {
    return (await readCapabilities(em)).catalog;
}
export async function readStudioFlags(em: EntityManager): Promise<{
    hasCatalog: boolean;
    hasAttachments: boolean;
    promotions: boolean;
    cart: boolean;
    customer_groups: boolean;
}> {
    const capabilities = await readCapabilities(em);
    return {
        hasCatalog: capabilities.catalog,
        hasAttachments: capabilities.attachments,
        promotions: capabilities.promotions,
        cart: capabilities.cart,
        customer_groups: capabilities.customer_groups,
    };
}
