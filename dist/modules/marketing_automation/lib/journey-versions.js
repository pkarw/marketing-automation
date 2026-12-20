import { findAndCountWithDecryption, findOneWithDecryption, findWithDecryption } from "@open-mercato/shared/lib/encryption/find";
import { MarketingCampaignRun, MarketingJourneyVersion, MarketingShadowRunEntry } from "../data/entities.js";
import { marketingEmailHash } from "./email-lookup.js";
import { assignCanaryVersion, diffJourneyDefinitions, evaluateJourneyGates, simulatePersonas, } from "./engine/journey-ops.js";
import { maskEmail } from "./engine/sender-pools.js";
export async function listJourneyVersions(em, scope, campaignId) {
    const rows = await findWithDecryption(em, MarketingJourneyVersion, { ...scope, campaignId }, { orderBy: { versionNumber: 'DESC' } }, scope);
    const pinned = await findWithDecryption(em, MarketingCampaignRun, { ...scope, campaignId, status: { $in: ['running', 'waiting', 'claimed', 'paused'] } }, undefined, scope);
    return rows.map((row) => ({
        id: row.id,
        versionNumber: row.versionNumber,
        status: row.status,
        canaryPercent: row.canaryPercent,
        shadowEnabled: row.shadowEnabled,
        changeSummary: row.changeSummary ?? null,
        createdBy: row.createdBy ?? null,
        createdAt: row.createdAt.toISOString(),
        publishedAt: row.publishedAt?.toISOString() ?? null,
        activeRuns: pinned.filter((run) => run.pinnedJourneyVersionId === row.id).length,
    }));
}
export async function snapshotJourneyVersion(em, scope, campaign, createdBy, summary) {
    const existing = await findWithDecryption(em, MarketingJourneyVersion, { ...scope, campaignId: campaign.id }, { orderBy: { versionNumber: 'DESC' }, limit: 1 }, scope);
    const versionNumber = (existing[0]?.versionNumber ?? 0) + 1;
    const row = em.create(MarketingJourneyVersion, {
        ...scope,
        campaignId: campaign.id,
        versionNumber,
        status: 'draft',
        definitionJson: (campaign.definition ?? {}),
        changeSummary: summary,
        createdBy,
    });
    em.persist(row);
    await em.flush();
    return row;
}
export async function diffJourneyVersions(em, scope, campaignId, fromId, toId) {
    const from = await findOneWithDecryption(em, MarketingJourneyVersion, { id: fromId, campaignId, ...scope }, undefined, scope);
    const to = await findOneWithDecryption(em, MarketingJourneyVersion, { id: toId, campaignId, ...scope }, undefined, scope);
    if (!from || !to)
        return null;
    return {
        from: { id: from.id, versionNumber: from.versionNumber, status: from.status },
        to: { id: to.id, versionNumber: to.versionNumber, status: to.status },
        nodes: diffJourneyDefinitions(from.definitionJson, to.definitionJson),
    };
}
export async function setShadowRun(em, scope, versionId, enabled) {
    const version = await findOneWithDecryption(em, MarketingJourneyVersion, { id: versionId, ...scope }, undefined, scope);
    if (!version)
        return null;
    version.shadowEnabled = enabled;
    await em.flush();
    return version;
}
export async function recordShadowDecision(em, scope, input) {
    const result = evaluateJourneyGates({
        personId: input.personId,
        email: input.email,
        timeZone: input.timeZone,
        consentState: 'subscribed',
    });
    const entry = em.create(MarketingShadowRunEntry, {
        ...scope,
        campaignId: input.campaignId,
        journeyVersionId: input.journeyVersionId,
        personId: input.personId,
        recipientEmail: input.email ?? null,
        emailHash: input.email ? marketingEmailHash(input.email) : null,
        stepId: result.path[result.path.length - 1] ?? 'entry',
        channel: 'email',
        plannedSendAt: result.plannedSendAt ? new Date(result.plannedSendAt) : null,
        decision: result.decision,
        reasonCode: result.reasonCode,
        renderedPreviewJson: { transport: 'noop', decision: result.decision, reasonCode: result.reasonCode },
    });
    em.persist(entry);
    await em.flush();
    return entry;
}
export async function listShadowEntries(em, scope, campaignId, canViewPii) {
    const [rows, total] = await findAndCountWithDecryption(em, MarketingShadowRunEntry, { ...scope, campaignId }, { orderBy: { createdAt: 'DESC' }, limit: 100 }, scope);
    const wouldSend = rows.filter((row) => row.decision === 'would_send').length;
    const stopped = rows.filter((row) => row.decision !== 'would_send').length;
    const renderErrors = rows.filter((row) => row.reasonCode === 'render_error').length;
    return {
        total,
        kpis: { wouldSend, stopped, renderErrors },
        items: rows.map((row) => ({
            id: row.id,
            recipient: canViewPii ? (row.recipientEmail ?? '') : maskEmail(row.recipientEmail),
            stepId: row.stepId,
            channel: row.channel,
            plannedSendAt: row.plannedSendAt?.toISOString() ?? null,
            decision: row.decision,
            reasonCode: row.reasonCode,
            preview: row.renderedPreviewJson ?? null,
            createdAt: row.createdAt.toISOString(),
        })),
    };
}
export function runPersonaSimulator(ids) {
    return simulatePersonas(ids).map((persona) => ({
        id: persona.id,
        labelKey: persona.labelKey,
        fallback: persona.fallback,
        decision: persona.result.decision,
        reasonCode: persona.result.reasonCode,
        path: persona.result.path,
        plannedSendAt: persona.result.plannedSendAt,
    }));
}
export async function setCanaryPercent(em, scope, versionId, percent) {
    const version = await findOneWithDecryption(em, MarketingJourneyVersion, { id: versionId, ...scope }, undefined, scope);
    if (!version)
        return null;
    version.canaryPercent = percent;
    version.status = percent >= 100 ? 'live' : percent > 0 ? 'canary' : version.status;
    if (percent >= 100)
        version.publishedAt = new Date();
    await em.flush();
    return version;
}
export async function rollbackJourneyVersion(em, scope, campaignId, liveVersionId) {
    const versions = await findWithDecryption(em, MarketingJourneyVersion, { ...scope, campaignId }, undefined, scope);
    for (const version of versions) {
        if (version.id === liveVersionId) {
            version.status = 'live';
            version.canaryPercent = 100;
        }
        else if (version.status === 'canary' || version.status === 'live') {
            version.status = 'archived';
            version.canaryPercent = 0;
            version.archivedAt = new Date();
        }
    }
    await em.flush();
    return versions.find((version) => version.id === liveVersionId) ?? null;
}
export async function resolvePinnedJourneyVersion(em, scope, campaignId, personId) {
    const versions = await findWithDecryption(em, MarketingJourneyVersion, { ...scope, campaignId }, undefined, scope);
    const live = versions.find((version) => version.status === 'live');
    const canary = versions.find((version) => version.status === 'canary');
    if (!live && !canary)
        return versions[0]?.id ?? null;
    return assignCanaryVersion({
        personId,
        journeyId: campaignId,
        canaryPercent: canary?.canaryPercent ?? 0,
        liveVersionId: live?.id ?? canary.id,
        canaryVersionId: canary?.id ?? null,
    });
}
export async function pruneShadowRuns(em, scope, now) {
    const cutoff = new Date(now.getTime() - 14 * 86400000);
    const rows = await findWithDecryption(em, MarketingShadowRunEntry, { ...scope, createdAt: { $lt: cutoff } }, undefined, scope);
    for (const row of rows)
        em.remove(row);
    if (rows.length > 0)
        await em.flush();
    return rows.length;
}
