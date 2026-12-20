import { findAndCountWithDecryption, findOneWithDecryption, findWithDecryption } from "@open-mercato/shared/lib/encryption/find";
import { MarketingEspWebhookLog } from "../data/entities.js";
import { redactPayload } from "./redact.js";
export const ESP_WEBHOOK_RING_SIZE = 500;
export async function recordEspWebhookLog(source, scope, input) {
    if (!scope)
        return;
    try {
        const em = source.fork();
        const row = em.create(MarketingEspWebhookLog, {
            tenantId: scope.tenantId,
            organizationId: scope.organizationId,
            provider: input.provider,
            hmacStatus: input.hmacStatus,
            resolvedBrandId: input.resolvedBrandId ?? null,
            eventType: input.eventType ?? null,
            httpStatus: input.httpStatus,
            rawErrorCode: input.rawErrorCode ?? null,
            redactedPayload: input.payload ? redactPayload(input.payload) : null,
        });
        em.persist(row);
        await em.flush();
        const extras = await findWithDecryption(em, MarketingEspWebhookLog, { ...scope }, { orderBy: { createdAt: 'DESC' }, offset: ESP_WEBHOOK_RING_SIZE, limit: 50 }, scope);
        for (const extra of extras)
            em.remove(extra);
        if (extras.length > 0)
            await em.flush();
    }
    catch {
        // Diagnostics must never fail the webhook itself.
    }
}
export async function listEspWebhookLogs(em, scope, options = {}) {
    const where = { ...scope };
    if (options.provider)
        where.provider = options.provider;
    if (options.hmacStatus)
        where.hmacStatus = options.hmacStatus;
    if (options.eventType)
        where.eventType = options.eventType;
    const [rows, total] = await findAndCountWithDecryption(em, MarketingEspWebhookLog, where, { orderBy: { createdAt: 'DESC' }, limit: Math.min(Math.max(options.limit ?? 100, 1), ESP_WEBHOOK_RING_SIZE) }, scope);
    return {
        total,
        items: rows.map((row) => ({
            id: row.id,
            provider: row.provider,
            hmacStatus: row.hmacStatus,
            resolvedBrandId: row.resolvedBrandId ?? null,
            eventType: row.eventType ?? null,
            httpStatus: row.httpStatus,
            rawErrorCode: row.rawErrorCode ?? null,
            createdAt: row.createdAt.toISOString(),
        })),
    };
}
export async function readEspWebhookLog(em, scope, id) {
    const row = await findOneWithDecryption(em, MarketingEspWebhookLog, { id, ...scope }, undefined, scope);
    if (!row)
        return null;
    return {
        id: row.id,
        provider: row.provider,
        hmacStatus: row.hmacStatus,
        resolvedBrandId: row.resolvedBrandId ?? null,
        eventType: row.eventType ?? null,
        httpStatus: row.httpStatus,
        rawErrorCode: row.rawErrorCode ?? null,
        redactedPayload: row.redactedPayload ?? null,
        createdAt: row.createdAt.toISOString(),
    };
}
