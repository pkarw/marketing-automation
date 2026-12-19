import { createHash } from "node:crypto";
import type { EntityManager } from "@mikro-orm/postgresql";
import { findWithDecryption } from "@open-mercato/shared/lib/encryption/find";
import { MarketingConsent, MarketingConsentEvent, MarketingGdprAuditExport, MarketingMessageSend, MarketingSubjectErasure, } from "../data/entities.js";
type Scope = {
    tenantId: string;
    organizationId: string;
};
export async function listAuditExports(em: EntityManager, scope: Scope) {
    const rows = await findWithDecryption(em, MarketingGdprAuditExport, scope, { orderBy: { createdAt: 'DESC' }, limit: 50 }, scope);
    return rows.map((row) => ({
        id: row.id,
        scopeKind: row.scopeKind,
        subjectEntityId: row.subjectEntityId ?? null,
        format: row.format,
        fileSha256: row.fileSha256,
        generatedBy: row.generatedBy ?? null,
        createdAt: row.createdAt.toISOString(),
    }));
}
export async function generateAuditPack(em: EntityManager, scope: Scope, input: {
    scopeKind: 'subject' | 'tenant';
    subjectEntityId?: string | null;
    periodFrom?: Date | null;
    periodTo?: Date | null;
    format: 'zip' | 'pdf';
    generatedBy?: string | null;
}) {
    const consents = input.subjectEntityId
        ? await findWithDecryption(em, MarketingConsent, { ...scope, subjectEntityId: input.subjectEntityId }, undefined, scope)
        : await findWithDecryption(em, MarketingConsent, scope, { limit: 500 }, scope);
    const events = input.subjectEntityId
        ? await findWithDecryption(em, MarketingConsentEvent, { ...scope, subjectEntityId: input.subjectEntityId }, undefined, scope)
        : await findWithDecryption(em, MarketingConsentEvent, scope, { limit: 500 }, scope);
    const sends = input.subjectEntityId
        ? await findWithDecryption(em, MarketingMessageSend, { ...scope, subjectEntityId: input.subjectEntityId }, { limit: 200 }, scope)
        : await findWithDecryption(em, MarketingMessageSend, scope, { limit: 200 }, scope);
    const erasures = input.subjectEntityId
        ? await findWithDecryption(em, MarketingSubjectErasure, { ...scope, subjectEntityId: input.subjectEntityId }, undefined, scope)
        : await findWithDecryption(em, MarketingSubjectErasure, scope, { limit: 200 }, scope);
    const payload = {
        generatedAt: new Date().toISOString(),
        scopeKind: input.scopeKind,
        subjectEntityId: input.subjectEntityId ?? null,
        consents: consents.map((row) => ({
            channel: row.channel,
            state: row.state,
            source: row.source,
            reason: row.reason ?? null,
            updatedAt: row.updatedAt.toISOString(),
        })),
        consentEvents: events.map((row) => ({
            channel: row.channel,
            state: row.state,
            source: row.source,
            occurredAt: row.occurredAt.toISOString(),
        })),
        sends: sends.map((row) => ({
            channel: row.channel,
            status: row.status,
            sentAt: row.sentAt.toISOString(),
        })),
        erasures: erasures.map((row) => ({ erasedAt: row.erasedAt.toISOString() })),
        legalRetention: {
            reason: 'legal_retention',
            note: 'Suppression hashes are retained after erasure so the address cannot be mailed again.',
        },
    };
    const serialized = JSON.stringify(payload);
    const fileSha256 = createHash('sha256').update(serialized).digest('hex');
    const row = em.create(MarketingGdprAuditExport, {
        ...scope,
        scopeKind: input.scopeKind,
        subjectEntityId: input.subjectEntityId ?? null,
        periodFrom: input.periodFrom ?? null,
        periodTo: input.periodTo ?? null,
        format: input.format,
        fileSha256,
        payload,
        generatedBy: input.generatedBy ?? null,
    });
    em.persist(row);
    await em.flush();
    return { id: row.id, fileSha256, payload, format: row.format };
}
export async function readAuditPack(em: EntityManager, scope: Scope, id: string) {
    const rows = await findWithDecryption(em, MarketingGdprAuditExport, { ...scope, id }, undefined, scope);
    return rows[0] ?? null;
}
