import type { EntityManager } from "@mikro-orm/postgresql";
import type { SearchBuildContext } from "@open-mercato/shared/modules/search";
import { findOneWithDecryption } from "@open-mercato/shared/lib/encryption/find";
type ScopedEntity = {
    id: string;
    tenantId: string;
    organizationId: string;
};
/**
 * Reload a search record through the decrypting finder, scoped to the tenant and organization
 * the indexer already resolved. Search indexing must never persist ciphertext or skip scope.
 */
export async function loadSearchRecord<T extends ScopedEntity>(ctx: SearchBuildContext, entity: {
    new (): T;
}): Promise<Record<string, unknown>> {
    const tenantId = typeof ctx.tenantId === 'string' ? ctx.tenantId : null;
    const organizationId = typeof ctx.organizationId === 'string' ? ctx.organizationId : null;
    const id = typeof ctx.record.id === 'string' ? ctx.record.id : null;
    const container = ctx.container as {
        resolve?: (token: string) => EntityManager;
    } | undefined;
    const em = container?.resolve?.('em');
    if (!tenantId || !organizationId || !id || !em)
        return ctx.record;
    const row = await findOneWithDecryption(em, entity, { id, tenantId, organizationId }, undefined, { tenantId, organizationId });
    if (!row)
        return ctx.record;
    return row as unknown as Record<string, unknown>;
}
export function recordText(record: Record<string, unknown>, ...keys: string[]): string | null {
    for (const key of keys) {
        const value = record[key];
        if (typeof value === 'string' && value.trim())
            return value.trim();
    }
    return null;
}
export function isLiveRecord(record: Record<string, unknown>): boolean {
    return record.deletedAt == null && record.deleted_at == null;
}
