import type { EntityManager } from "@mikro-orm/postgresql";
import { findOrganizationInTenant } from "@open-mercato/core/modules/customer_accounts/lib/organizationLookup";
import { resolveTrackingBaseUrl } from "./tracking/secret.js";
import { preferencesUrl } from "./tracking/urls.js";
/**
 * The absolute preference-centre URL for one organization, or null when it cannot be built.
 *
 * Shared by the real send, the test send and the message preview so `{{preferencesUrl}}` is the
 * same link in all three. Null leaves the placeholder in place rather than publishing a URL that
 * 404s: a missing public origin or an organization with no slug has nothing honest to point at.
 */
export async function resolvePreferencesUrl(em: EntityManager, scope: {
    tenantId: string;
    organizationId: string;
}): Promise<string | null> {
    const baseUrl = resolveTrackingBaseUrl();
    if (!baseUrl)
        return null;
    try {
        const organization = await findOrganizationInTenant(em, scope.organizationId, scope.tenantId);
        return preferencesUrl(baseUrl, organization?.slug ?? null);
    }
    catch {
        // The message still has to go out. A slug lookup that throws leaves the placeholder rather than
        // failing a send whose unsubscribe link is fine.
        return null;
    }
}
