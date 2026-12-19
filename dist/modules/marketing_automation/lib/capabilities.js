import { CATALOG_PRODUCTS, CUSTOMER_USERS, PROMOTIONS, SALES_ORDERS, USER_DEVICES, WARRANTY_CLAIMS, SALES_CHANNELS, COMMUNICATION_CHANNELS, USER_TASKS, } from "./external/tables.js";
const PROBES = {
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
let cached = null;
let inFlight = null;
export function resetCapabilityCache() {
    cached = null;
    inFlight = null;
}
function emptyCapabilities() {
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
async function probe(em) {
    const entries = Object.entries(PROBES);
    const rows = await em.execute(`select ${entries.map(([name, table]) => `to_regclass('${table}') is not null as "${name}"`).join(', ')}`);
    const row = rows?.[0] ?? {};
    const result = emptyCapabilities();
    for (const key of Object.keys(result)) {
        result[key] = row[key] === true;
    }
    return result;
}
export async function readCapabilities(em) {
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
export async function hasSales(em) {
    return (await readCapabilities(em)).sales;
}
export async function hasCatalog(em) {
    return (await readCapabilities(em)).catalog;
}
export async function readStudioFlags(em) {
    const capabilities = await readCapabilities(em);
    return {
        hasCatalog: capabilities.catalog,
        hasAttachments: capabilities.attachments,
        promotions: capabilities.promotions,
        cart: capabilities.cart,
        customer_groups: capabilities.customer_groups,
    };
}
