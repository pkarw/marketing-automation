import type { EntityManager } from "@mikro-orm/postgresql";
import { findOneWithDecryption } from "@open-mercato/shared/lib/encryption/find";
import { CustomerEntity } from "@open-mercato/core/modules/customers/data/entities";
import { reportError } from "@open-mercato/telemetry";
import { removeEmailIndexForSubject, upsertEmailIndex, currentEmailIndexSecret } from "./email-index.js";
import type { SubscriberContext } from "./subscriber-forward.js";
/**
 * Keeps the blind index aligned with person create, update and delete.
 *
 * `customers.person.created` puts the profile id in `payload.id` and the customer in `payload.entityId`.
 * The address may be absent (it is encrypted on the customer row), so a miss falls through to a
 * decrypting read. Delete unlinks every row for that customer.
 */
export async function syncEmailIndexFromPerson(payload: Record<string, unknown>, ctx: SubscriberContext, removed = false): Promise<void> {
    const tenantId = typeof payload.tenantId === 'string' ? payload.tenantId : '';
    const organizationId = typeof payload.organizationId === 'string' ? payload.organizationId : '';
    const subjectEntityId = typeof payload.entityId === 'string' ? payload.entityId : '';
    if (!tenantId || !organizationId || !subjectEntityId)
        return;
    const scope = { tenantId, organizationId };
    try {
        const em = ctx.resolve<EntityManager>('em').fork();
        if (removed) {
            await removeEmailIndexForSubject(em, scope, subjectEntityId);
            return;
        }
        const secret = currentEmailIndexSecret();
        if (!secret)
            return;
        const fromPayload = typeof payload.primaryEmail === 'string'
            ? payload.primaryEmail
            : typeof payload.email === 'string' ? payload.email : '';
        let email = fromPayload;
        if (!email) {
            const person = await findOneWithDecryption(em, CustomerEntity, {
                id: subjectEntityId,
                ...scope,
                deletedAt: null,
            }, undefined, scope);
            email = person?.primaryEmail ?? '';
        }
        if (!email)
            return;
        await upsertEmailIndex(em, scope, subjectEntityId, email, secret);
    }
    catch (error) {
        reportError(error, {
            module: 'marketing_automation',
            code: 'marketing_automation.email_index_sync_failed',
        });
    }
}
