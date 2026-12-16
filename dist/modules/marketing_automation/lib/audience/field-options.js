import { CATALOG_PRODUCT_CATEGORIES, CUSTOMER_TAGS, SALES_CHANNELS, } from "../external/tables.js";
import { hasCatalog, hasSales } from "../capabilities.js";
/**
 * Capped, and the cap is the point.
 *
 * A dropdown of ten thousand categories is not a dropdown. Where a shop exceeds the cap the list is a
 * starting point rather than a promise, which is why the response says how many were returned and the
 * screen offers a free-text escape for anything not listed.
 */
const MAX_OPTIONS = 500;
async function slugs(em, sql, params) {
    const rows = await em.getConnection().execute(sql, params);
    return rows
        .filter((row) => !!row.value)
        .map((row) => ({ value: row.value, label: row.label || row.value }));
}
/** Column names checked against the live schema: `customer_tags` names its display column `label`, and has no `deleted_at`. */
export async function loadTagOptions(em, scope) {
    return slugs(em, `select slug as value, label as label
       from ${CUSTOMER_TAGS}
      where tenant_id = ? and organization_id = ?
      order by label
      limit ?`, [scope.tenantId, scope.organizationId, MAX_OPTIONS]);
}
/**
 * Inactive categories and channels are OFFERED, deliberately.
 *
 * An audience asks what somebody has bought, which is history: a category that was retired last month is
 * still the right way to reach the people who bought from it. Filtering on `is_active` would quietly make
 * those customers unreachable.
 */
export async function loadCategoryOptions(em, scope) {
    /**
     * Nothing to offer where the `catalog` module is not installed.
     *
     * An empty option list rather than an error: the builder renders a field with no choices, which is the honest
     * shape — the field exists in the vocabulary, and this shop has nothing to put in it. Offering choices read
     * from a table that does not exist would be the alternative, and there is none.
     */
    if (!(await hasCatalog(em)))
        return [];
    return slugs(em, `select slug as value, name as label
       from ${CATALOG_PRODUCT_CATEGORIES}
      where tenant_id = ? and organization_id = ? and deleted_at is null and slug is not null
      order by name
      limit ?`, [scope.tenantId, scope.organizationId, MAX_OPTIONS]);
}
export async function loadChannelOptions(em, scope) {
    /**
     * Nothing to offer where the `sales` module is not installed.
     *
     * An empty option list rather than an error: the builder renders a field with no choices, which is the honest
     * shape — the field exists in the vocabulary, and this shop has nothing to put in it. Offering choices read
     * from a table that does not exist would be the alternative, and there is none.
     */
    if (!(await hasSales(em)))
        return [];
    return slugs(em, `select code as value, name as label
       from ${SALES_CHANNELS}
      where tenant_id = ? and organization_id = ? and deleted_at is null and code is not null
      order by name
      limit ?`, [scope.tenantId, scope.organizationId, MAX_OPTIONS]);
}
