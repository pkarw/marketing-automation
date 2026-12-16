/**
 * Every tool in the pack is scoped, with no fallback.
 *
 * An agent principal without a tenant is not a principal this module can serve: answering with data from
 * "somewhere" is how a cross-tenant leak looks from the inside.
 */
export function requireToolScope(context) {
    const tenantId = context.tenantId?.trim();
    const organizationId = context.organizationId?.trim();
    if (!tenantId || !organizationId) {
        throw new Error('[internal] marketing AI tools require a tenant and organization scope');
    }
    return { tenantId, organizationId };
}
