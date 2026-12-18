import { CATALOG_PRODUCTS, SALES_ORDERS } from "./external/tables.js";
const PROBES = {
    sales: SALES_ORDERS,
    catalog: CATALOG_PRODUCTS,
};
/**
 * Cached for the life of the process.
 *
 * The answer changes only when migrations run, and enabling a module already requires `yarn generate` and a
 * restart — so a per-request probe would buy nothing and cost a round trip on every audience evaluation, which
 * is the hottest path in the module. `resetCapabilityCache` exists for tests, and is the only way to clear it.
 */
let cached = null;
let inFlight = null;
export function resetCapabilityCache() {
    cached = null;
    inFlight = null;
}
async function probe(em) {
    const entries = Object.entries(PROBES);
    /**
     * One statement for all of them, and `to_regclass` rather than `information_schema`.
     *
     * `to_regclass` respects the search path, so it answers for the schema this connection actually reads —
     * which is the schema the failing query would have used.
     */
    const rows = await em.execute(`select ${entries.map(([name, table]) => `to_regclass('${table}') is not null as "${name}"`).join(', ')}`);
    const row = rows?.[0] ?? {};
    return {
        sales: row.sales === true,
        catalog: row.catalog === true,
    };
}
export async function readCapabilities(em) {
    if (cached)
        return cached;
    /**
     * Shared in flight, so a cold start serving twenty concurrent requests probes once.
     *
     * A failed probe is NOT cached: a connection that was down when the first request arrived must not leave the
     * module permanently convinced that sales does not exist, which would silently empty every order audience.
     */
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
/** Convenience for the many call sites that need exactly one answer. */
export async function hasSales(em) {
    return (await readCapabilities(em)).sales;
}
export async function hasCatalog(em) {
    return (await readCapabilities(em)).catalog;
}
/**
 * What the email studio can offer on top of sales and catalog.
 *
 * `hasCatalog` is the same answer as `catalog`, named the way the studio asks it.
 * `hasAttachments` is true when a media table is installed, so the editor can show the
 * platform's picker and otherwise fall back to a URL field. The probe is a name check,
 * not a read of anyone's files.
 */
export async function readStudioFlags(em) {
    const capabilities = await readCapabilities(em);
    let hasAttachments = false;
    try {
        const rows = await em.execute(`select (
         to_regclass('attachments') is not null
         or to_regclass('files') is not null
         or to_regclass('storage_files') is not null
         or to_regclass('media_assets') is not null
       ) as attachments`);
        hasAttachments = rows?.[0]?.attachments === true;
    }
    catch {
        hasAttachments = false;
    }
    return { hasCatalog: capabilities.catalog, hasAttachments };
}
