import type { EntityManager } from "@mikro-orm/postgresql";
import { findAndCountWithDecryption, findOneWithDecryption, findWithDecryption } from "@open-mercato/shared/lib/encryption/find";
import { MarketingCampaignRun, MarketingEmailTemplate, MarketingForm, MarketingTemplateRevision } from "../data/entities.js";
import { diffTemplateSnapshots, type TemplateChange } from "./engine/template-diff.js";
export const MAX_TEMPLATE_REVISIONS = 30;
export type TemplateKind = 'email' | 'form';
export type TemplateScope = {
    tenantId: string;
    organizationId: string;
};
export async function recordTemplateRevision(em: EntityManager, scope: TemplateScope, input: {
    templateId: string;
    templateKind: TemplateKind;
    snapshot: Record<string, unknown>;
    changeSummary?: string | null;
    actorId?: string | null;
    restoredFromVersion?: number | null;
}): Promise<MarketingTemplateRevision> {
    const latest = await findWithDecryption(em, MarketingTemplateRevision, { ...scope, templateId: input.templateId, templateKind: input.templateKind }, { orderBy: { versionNumber: 'DESC' }, limit: 1 }, scope);
    const versionNumber = (latest[0]?.versionNumber ?? 0) + 1;
    const row = em.create(MarketingTemplateRevision, {
        tenantId: scope.tenantId,
        organizationId: scope.organizationId,
        templateId: input.templateId,
        templateKind: input.templateKind,
        versionNumber,
        snapshotJson: input.snapshot,
        changeSummary: input.changeSummary ?? null,
        createdBy: input.actorId ?? null,
        restoredFromVersion: input.restoredFromVersion ?? null,
    });
    em.persist(row);
    await em.flush();
    const extras = await findWithDecryption(em, MarketingTemplateRevision, { ...scope, templateId: input.templateId, templateKind: input.templateKind }, { orderBy: { versionNumber: 'ASC' } }, scope);
    if (extras.length > MAX_TEMPLATE_REVISIONS) {
        for (const extra of extras.slice(0, extras.length - MAX_TEMPLATE_REVISIONS))
            em.remove(extra);
        await em.flush();
    }
    return row;
}
export async function listTemplateRevisions(em: EntityManager, scope: TemplateScope, templateId: string, templateKind: TemplateKind) {
    const rows = await findWithDecryption(em, MarketingTemplateRevision, { ...scope, templateId, templateKind }, { orderBy: { versionNumber: 'DESC' } }, scope);
    const pinned = await findAndCountWithDecryption(em, MarketingCampaignRun, { ...scope, pinnedTemplateVersionId: { $in: rows.map((row) => row.id) }, status: { $in: ['running', 'waiting', 'claimed', 'paused'] } }, undefined, scope);
    const pinnedCounts = new Map<string, number>();
    for (const run of pinned[0]) {
        if (!run.pinnedTemplateVersionId)
            continue;
        pinnedCounts.set(run.pinnedTemplateVersionId, (pinnedCounts.get(run.pinnedTemplateVersionId) ?? 0) + 1);
    }
    return rows.map((row) => ({
        id: row.id,
        versionNumber: row.versionNumber,
        changeSummary: row.changeSummary ?? null,
        createdBy: row.createdBy ?? null,
        createdAt: row.createdAt.toISOString(),
        restoredFromVersion: row.restoredFromVersion ?? null,
        activeRuns: pinnedCounts.get(row.id) ?? 0,
    }));
}
export async function readTemplateRevision(em: EntityManager, scope: TemplateScope, templateId: string, versionId: string) {
    return findOneWithDecryption(em, MarketingTemplateRevision, { id: versionId, templateId, ...scope }, undefined, scope);
}
export async function diffTemplateRevisions(em: EntityManager, scope: TemplateScope, templateId: string, leftId: string, rightId: string): Promise<{
    left: number;
    right: number;
    changes: TemplateChange[];
} | null> {
    const left = await readTemplateRevision(em, scope, templateId, leftId);
    const right = await readTemplateRevision(em, scope, templateId, rightId);
    if (!left || !right)
        return null;
    return {
        left: left.versionNumber,
        right: right.versionNumber,
        changes: diffTemplateSnapshots(left.snapshotJson, right.snapshotJson),
    };
}
export async function latestPublishedTemplateVersionId(em: EntityManager, scope: TemplateScope, templateId: string, templateKind: TemplateKind = 'email'): Promise<string | null> {
    const rows = await findWithDecryption(em, MarketingTemplateRevision, { ...scope, templateId, templateKind }, { orderBy: { versionNumber: 'DESC' }, limit: 1 }, scope);
    return rows[0]?.id ?? null;
}
export async function snapshotCurrentTemplate(em: EntityManager, scope: TemplateScope, templateId: string, templateKind: TemplateKind): Promise<Record<string, unknown> | null> {
    if (templateKind === 'email') {
        const row = await findOneWithDecryption(em, MarketingEmailTemplate, { id: templateId, ...scope, deletedAt: null }, undefined, scope);
        if (!row)
            return null;
        return { name: row.name, document: row.document };
    }
    const row = await findOneWithDecryption(em, MarketingForm, { id: templateId, ...scope }, undefined, scope);
    if (!row)
        return null;
    return {
        title: row.title,
        slug: row.slug,
        description: row.description ?? null,
        fields: row.fields,
        consentText: row.consentText ?? null,
    };
}
