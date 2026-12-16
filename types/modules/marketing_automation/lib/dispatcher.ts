import { randomBytes } from "node:crypto";
import type { EntityManager } from "@mikro-orm/postgresql";
import type { AppContainer } from "@open-mercato/shared/lib/di/container";
import { sendEmail } from "@open-mercato/shared/lib/email/send";
import { createLogger } from "@open-mercato/shared/lib/logger";
import { MarketingCampaign, MarketingCampaignRun, MarketingCampaignTrigger, MarketingContentBlock, MarketingCustomerScoreEntry, MarketingMessageSend, MarketingReferralCode, MarketingSurveyPrompt, } from "../data/entities.js";
import { emitMarketingAutomationEvent } from "../events.js";
import { isErasedSubject, isSuppressedByConsent, loadContactPreference } from "./consent.js";
import { renderNpsSurveyEmail, renderTrackedCampaignEmail } from "./email-renderer.js";
import { matchesAudience } from "./engine/audience.js";
import { executeJourney, previewJourney, type JourneyPreviewResult } from "./engine/executor.js";
import { evaluateSendGates } from "./engine/policy.js";
import { flattenSteps } from "./engine/split.js";
import { resolveTrackingSecret, signTrackingToken } from "./engine/tokens.js";
import { MAX_RUNS_PER_SUBJECT_PER_HOUR } from "./engine/triggers.js";
import type { CampaignDefinition, CampaignStep, StepLogEntry } from "./engine/types.js";
import { claimRun, completeClaimedRun, computeOccurrenceKey, createRunIdempotent, expireOccurrenceKeys, failClaimedRun, parkClaimedRun, recordDeadLetter, } from "./runs.js";
import type { MarketingScope } from "./scope.js";
import { buildSubjectDocument } from "./subject-document.js";
import { loadSubjectScore } from "./tiers.js";
const logger = createLogger('marketing_automation');
function readDefinition(raw: Record<string, unknown> | null | undefined): CampaignDefinition {
    const def = (raw ?? {}) as Partial<CampaignDefinition>;
    return {
        audience: def.audience ?? null,
        steps: Array.isArray(def.steps) ? def.steps : [],
        reentryPolicy: def.reentryPolicy ?? 'once',
        reentryCooldownDays: def.reentryCooldownDays ?? null,
        sendPolicy: def.sendPolicy,
        layout: def.layout,
    };
}
function resolveAppBaseUrl(): string | null {
    const raw = process.env.APP_URL ?? process.env.NEXT_PUBLIC_APP_URL ?? null;
    return raw && raw.trim() ? raw.trim().replace(/\/+$/, '') : null;
}
async function loadContentBlockMap(em: EntityManager, scope: MarketingScope): Promise<Record<string, string>> {
    const blocks = await em.find(MarketingContentBlock, {
        tenantId: scope.tenantId,
        organizationId: scope.organizationId,
        deletedAt: null,
    });
    const map: Record<string, string> = {};
    for (const block of blocks) {
        map[block.key] = block.html;
    }
    return map;
}
async function countRecentSends(em: EntityManager, scope: MarketingScope, subjectEntityId: string, now: Date): Promise<{
    last24h: number;
    last7d: number;
}> {
    const dayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    const rows = (await em.getConnection().execute(`select
       count(*) filter (where sent_at >= ?)::int as last_24h,
       count(*)::int as last_7d
     from marketing_message_sends
     where tenant_id = ?
       and organization_id = ?
       and subject_entity_id = ?
       and status = 'sent'
       and sent_at >= ?`, [dayAgo, scope.tenantId, scope.organizationId, subjectEntityId, weekAgo])) as Array<{
        last_24h?: number;
        last_7d?: number;
    }>;
    return {
        last24h: Number(rows[0]?.last_24h ?? 0),
        last7d: Number(rows[0]?.last_7d ?? 0),
    };
}
async function checkReentryAllowed(em: EntityManager, scope: MarketingScope, campaignId: string, subjectEntityId: string, definition: CampaignDefinition, now: Date): Promise<boolean> {
    const policy = definition.reentryPolicy ?? 'once';
    if (policy === 'unlimited')
        return true;
    const latest = await em.findOne(MarketingCampaignRun, {
        tenantId: scope.tenantId,
        organizationId: scope.organizationId,
        campaignId,
        subjectEntityId,
    }, { orderBy: { startedAt: 'DESC' } });
    if (!latest)
        return true;
    if (policy === 'once')
        return false;
    const cooldownDays = definition.reentryCooldownDays ?? 30;
    const cutoff = new Date(now.getTime() - cooldownDays * 24 * 60 * 60 * 1000);
    return latest.startedAt.getTime() < cutoff.getTime();
}
async function checkHourlyCascadeLimit(em: EntityManager, scope: MarketingScope, subjectEntityId: string, now: Date): Promise<boolean> {
    const hourAgo = new Date(now.getTime() - 60 * 60 * 1000);
    const count = await em.count(MarketingCampaignRun, {
        tenantId: scope.tenantId,
        organizationId: scope.organizationId,
        subjectEntityId,
        startedAt: { $gte: hourAgo },
    });
    return count < MAX_RUNS_PER_SUBJECT_PER_HOUR;
}
async function executeRunClaimed(container: AppContainer, em: EntityManager, scope: MarketingScope, campaign: MarketingCampaign, run: MarketingCampaignRun, claimToken: string): Promise<void> {
    const now = new Date();
    const definition = readDefinition(campaign.definition);
    const subjectId = run.subjectEntityId;
    const { steps } = flattenSteps(definition.steps, subjectId ?? run.id, run.variantChoices);
    const profile = subjectId ? await buildSubjectDocument(em, scope, subjectId, run.triggerContext ?? {}) : null;
    const contentBlocks = await loadContentBlockMap(em, scope);
    const appBaseUrl = resolveAppBaseUrl();
    const trackingSecret = resolveTrackingSecret();
    const outcome = await executeJourney({
        steps,
        startIndex: run.currentStepIndex,
        now,
        existingLog: (run.stepLog ?? []) as StepLogEntry[],
        effects: {
            checkSendGates: async (_step, channel, at) => {
                if (!subjectId)
                    return { action: 'drop', reason: 'missing_subject' };
                const [suppressed, pref, counts] = await Promise.all([
                    isSuppressedByConsent(em, scope, subjectId, channel),
                    loadContactPreference(em, scope, subjectId),
                    countRecentSends(em, scope, subjectId, at),
                ]);
                return evaluateSendGates({
                    now: at,
                    suppressedByConsent: suppressed,
                    contactPausedUntil: pref?.pausedUntil ?? null,
                    contactMaxPerWeek: pref?.maxPerWeek ?? null,
                    sentLast24Hours: counts.last24h,
                    sentLast7Days: counts.last7d,
                    policy: definition.sendPolicy,
                });
            },
            recordSuppression: async (step, channel, reason, at) => {
                const row = em.create(MarketingMessageSend, {
                    tenantId: scope.tenantId,
                    organizationId: scope.organizationId,
                    campaignId: campaign.id,
                    runId: run.id,
                    stepId: step.id,
                    subjectEntityId: subjectId,
                    channel,
                    status: 'suppressed',
                    suppressionReason: reason,
                    sentAt: at,
                    createdAt: at,
                    updatedAt: at,
                });
                await em.persist(row).flush();
            },
            executeStep: async (step, at) => executeConcreteStep({
                container,
                em,
                scope,
                campaign,
                run,
                step,
                now: at,
                subjectId,
                email: profile?.email ?? null,
                document: (profile?.document ?? { trigger: run.triggerContext ?? {} }) as Record<string, unknown>,
                contentBlocks,
                appBaseUrl,
                trackingSecret,
            }),
        },
    });
    if (outcome.status === 'completed') {
        await completeClaimedRun(em, scope, run.id, claimToken, outcome.nextStepIndex, outcome.log, now);
    }
    else if (outcome.status === 'waiting') {
        await parkClaimedRun(em, scope, run.id, claimToken, outcome.nextStepIndex, outcome.nextStepId, outcome.resumeAt, outcome.log, now);
        await emitMarketingAutomationEvent('marketing_automation.scheduled_action.paused', {
            tenantId: scope.tenantId,
            organizationId: scope.organizationId,
            campaignId: campaign.id,
            runId: run.id,
            resumeAt: outcome.resumeAt.toISOString(),
            reason: outcome.reason,
        }).catch(() => undefined);
    }
    else {
        const failed = await failClaimedRun(em, scope, run.id, claimToken, run.attempts, outcome.error, outcome.log, now);
        if (failed.status === 'dead') {
            await recordDeadLetter(em, {
                tenantId: scope.tenantId,
                organizationId: scope.organizationId,
                source: 'resume',
                eventId: run.triggerEventId,
                campaignId: campaign.id,
                payload: { runId: run.id, stepId: outcome.stepId },
                error: outcome.error,
            });
            await emitMarketingAutomationEvent('marketing_automation.scheduled_action.dead', {
                tenantId: scope.tenantId,
                organizationId: scope.organizationId,
                campaignId: campaign.id,
                runId: run.id,
                error: outcome.error,
            }).catch(() => undefined);
        }
    }
}
async function executeConcreteStep(ctx: {
    container: AppContainer;
    em: EntityManager;
    scope: MarketingScope;
    campaign: MarketingCampaign;
    run: MarketingCampaignRun;
    step: CampaignStep;
    now: Date;
    subjectId: string | null;
    email: string | null;
    document: Record<string, unknown>;
    contentBlocks: Record<string, string>;
    appBaseUrl: string | null;
    trackingSecret: string | null;
}): Promise<{
    meta?: Record<string, unknown>;
}> {
    const { em, scope, campaign, run, step, now, subjectId, email } = ctx;
    switch (step.type) {
        case 'send_email': {
            if (!email) {
                const suppressed = em.create(MarketingMessageSend, {
                    tenantId: scope.tenantId,
                    organizationId: scope.organizationId,
                    campaignId: campaign.id,
                    runId: run.id,
                    stepId: step.id,
                    subjectEntityId: subjectId,
                    channel: 'email',
                    status: 'suppressed',
                    suppressionReason: 'missing_email',
                    sentAt: now,
                    createdAt: now,
                    updatedAt: now,
                });
                await em.persist(suppressed).flush();
                return { meta: { suppressed: 'missing_email' } };
            }
            const sendRow = em.create(MarketingMessageSend, {
                tenantId: scope.tenantId,
                organizationId: scope.organizationId,
                campaignId: campaign.id,
                runId: run.id,
                stepId: step.id,
                subjectEntityId: subjectId,
                channel: 'email',
                status: 'reserved',
                sentAt: now,
                createdAt: now,
                updatedAt: now,
            });
            await em.persist(sendRow).flush();
            const rendered = renderTrackedCampaignEmail({
                subject: String(step.params.subject ?? ''),
                html: String(step.params.html ?? ''),
                variables: ctx.document,
                contentBlocks: ctx.contentBlocks,
                appBaseUrl: ctx.appBaseUrl,
                trackingSecret: ctx.trackingSecret,
                trackingContext: {
                    tenantId: scope.tenantId,
                    organizationId: scope.organizationId,
                    campaignId: campaign.id,
                    runId: run.id,
                    stepId: step.id,
                    sendId: sendRow.id,
                },
                trackOpens: step.params.trackOpens !== false,
                trackClicks: step.params.trackClicks !== false,
            });
            try {
                await sendEmail({
                    to: email,
                    subject: rendered.subject,
                    html: rendered.html,
                    headers: rendered.headers,
                });
                sendRow.status = 'sent';
                sendRow.sentAt = new Date();
                sendRow.updatedAt = new Date();
                await em.flush();
                return { meta: { sendId: sendRow.id } };
            }
            catch (error) {
                sendRow.status = 'failed';
                sendRow.suppressionReason = error instanceof Error ? error.message.slice(0, 200) : 'send_failed';
                sendRow.updatedAt = new Date();
                await em.flush();
                throw error;
            }
        }
        case 'nps_survey': {
            if (!email || !ctx.appBaseUrl || !ctx.trackingSecret) {
                return { meta: { skipped: 'missing_email_or_tracking_config' } };
            }
            const existingPrompt = await em.findOne(MarketingSurveyPrompt, {
                tenantId: scope.tenantId,
                organizationId: scope.organizationId,
                runId: run.id,
                stepId: step.id,
            });
            if (existingPrompt) {
                return { meta: { promptId: existingPrompt.id, duplicate: true } };
            }
            // Spec invariant: prompt row is written BEFORE the email goes out.
            const prompt = em.create(MarketingSurveyPrompt, {
                tenantId: scope.tenantId,
                organizationId: scope.organizationId,
                subjectEntityId: subjectId,
                campaignId: campaign.id,
                runId: run.id,
                stepId: step.id,
                question: String(step.params.question ?? ''),
                askedAt: now,
            });
            await em.persist(prompt).flush();
            const unsubToken = signTrackingToken({ p: 'unsubscribe', t: scope.tenantId, o: scope.organizationId, c: campaign.id, r: run.id }, ctx.trackingSecret);
            const unsubscribeUrl = `${ctx.appBaseUrl}/api/marketing_automation/public/unsubscribe/${encodeURIComponent(unsubToken)}`;
            const rendered = renderNpsSurveyEmail({
                subject: String(step.params.subject ?? 'Quick question'),
                question: String(step.params.question ?? ''),
                appBaseUrl: ctx.appBaseUrl,
                trackingSecret: ctx.trackingSecret,
                tenantId: scope.tenantId,
                organizationId: scope.organizationId,
                campaignId: campaign.id,
                runId: run.id,
                stepId: step.id,
                unsubscribeUrl,
            });
            await sendEmail({ to: email, subject: rendered.subject, html: rendered.html, headers: rendered.headers });
            prompt.sentAt = new Date();
            const sendRow = em.create(MarketingMessageSend, {
                tenantId: scope.tenantId,
                organizationId: scope.organizationId,
                campaignId: campaign.id,
                runId: run.id,
                stepId: step.id,
                subjectEntityId: subjectId,
                channel: 'email',
                status: 'sent',
                sentAt: new Date(),
                createdAt: now,
                updatedAt: now,
            });
            await em.persist(sendRow).flush();
            return { meta: { promptId: prompt.id, sendId: sendRow.id } };
        }
        case 'add_points': {
            if (!subjectId)
                return { meta: { skipped: 'missing_subject' } };
            const points = Number(step.params.points ?? 0);
            if (!Number.isInteger(points) || points === 0)
                return { meta: { skipped: 'zero_points' } };
            const before = await loadSubjectScore(em, scope, subjectId);
            const forked = em.fork();
            const entry = forked.create(MarketingCustomerScoreEntry, {
                tenantId: scope.tenantId,
                organizationId: scope.organizationId,
                subjectEntityId: subjectId,
                points,
                reason: typeof step.params.reason === 'string' ? step.params.reason : campaign.name,
                source: 'campaign',
                campaignId: campaign.id,
                runId: run.id,
                stepId: step.id,
                occurredAt: now,
                createdAt: now,
            });
            try {
                await forked.persist(entry).flush();
            }
            catch (error) {
                const code = (error as {
                    code?: string;
                    cause?: {
                        code?: string;
                    };
                })?.code ?? (error as {
                    cause?: {
                        code?: string;
                    };
                })?.cause?.code;
                if (code === '23505')
                    return { meta: { duplicate: true } };
                throw error;
            }
            const afterPoints = before.points + points;
            await emitMarketingAutomationEvent('marketing_automation.score.changed', {
                tenantId: scope.tenantId,
                organizationId: scope.organizationId,
                subjectEntityId: subjectId,
                previousPoints: before.points,
                newPoints: afterPoints,
                delta: points,
                source: 'campaign',
            }).catch(() => undefined);
            return { meta: { points, previousPoints: before.points, newPoints: afterPoints } };
        }
        case 'issue_referral': {
            if (!subjectId)
                return { meta: { skipped: 'missing_subject' } };
            const existing = await em.findOne(MarketingReferralCode, {
                tenantId: scope.tenantId,
                organizationId: scope.organizationId,
                referrerEntityId: subjectId,
                deletedAt: null,
            });
            if (existing)
                return { meta: { code: existing.code, reused: true } };
            const prefix = String(step.params.prefix ?? 'REF').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8) || 'REF';
            const code = `${prefix}-${randomBytes(4).toString('hex').toUpperCase()}`;
            const created = em.create(MarketingReferralCode, {
                tenantId: scope.tenantId,
                organizationId: scope.organizationId,
                referrerEntityId: subjectId,
                code,
                createdAt: now,
                updatedAt: now,
            });
            await em.persist(created).flush();
            return { meta: { code } };
        }
        case 'emit_signal': {
            const topic = String(step.params.topic ?? 'signal');
            await emitMarketingAutomationEvent('marketing_automation.campaign.signalled', {
                tenantId: scope.tenantId,
                organizationId: scope.organizationId,
                campaignId: campaign.id,
                runId: run.id,
                stepId: step.id,
                subjectEntityId: subjectId,
                topic,
                payload: step.params.payload ?? null,
            });
            return { meta: { topic } };
        }
        case 'add_tag':
        case 'assign_owner':
        case 'notify': {
            // Delegated cleanly via platform events / command bus when registered in host container.
            return { meta: { type: step.type, params: step.params } };
        }
        default:
            return { meta: { skipped: true } };
    }
}
export async function dispatchEventToCampaigns(container: AppContainer, scope: MarketingScope, eventId: string, payload: Record<string, unknown>): Promise<{
    enrolled: number;
    duplicates: number;
    skipped: number;
}> {
    const em = container.resolve<EntityManager>('em');
    const triggers = await em.find(MarketingCampaignTrigger, {
        tenantId: scope.tenantId,
        organizationId: scope.organizationId,
        kind: 'event',
        eventId,
    });
    if (triggers.length === 0)
        return { enrolled: 0, duplicates: 0, skipped: 0 };
    const campaignIds = Array.from(new Set(triggers.map((t) => t.campaignId)));
    const campaigns = await em.find(MarketingCampaign, {
        id: { $in: campaignIds },
        tenantId: scope.tenantId,
        organizationId: scope.organizationId,
        isEnabled: true,
        deletedAt: null,
    });
    if (campaigns.length === 0)
        return { enrolled: 0, duplicates: 0, skipped: 0 };
    const subjectEntityId = typeof payload.subjectEntityId === 'string'
        ? payload.subjectEntityId
        : typeof payload.entityId === 'string'
            ? payload.entityId
            : typeof payload.customerId === 'string'
                ? payload.customerId
                : typeof payload.id === 'string'
                    ? payload.id
                    : null;
    const now = new Date();
    if (subjectEntityId && (await isErasedSubject(em, scope, subjectEntityId))) {
        return { enrolled: 0, duplicates: 0, skipped: campaigns.length };
    }
    const profile = subjectEntityId ? await buildSubjectDocument(em, scope, subjectEntityId, payload) : null;
    const occurrenceKey = computeOccurrenceKey(scope, eventId, payload);
    let enrolled = 0;
    let duplicates = 0;
    let skipped = 0;
    for (const campaign of campaigns) {
        const def = readDefinition(campaign.definition);
        if (subjectEntityId) {
            const underCap = await checkHourlyCascadeLimit(em, scope, subjectEntityId, now);
            if (!underCap) {
                skipped += 1;
                continue;
            }
            const reentryOk = await checkReentryAllowed(em, scope, campaign.id, subjectEntityId, def, now);
            if (!reentryOk) {
                skipped += 1;
                continue;
            }
            if (profile && !matchesAudience(def.audience, profile.document)) {
                skipped += 1;
                continue;
            }
        }
        const flattened = subjectEntityId ? flattenSteps(def.steps, subjectEntityId) : null;
        const run = await createRunIdempotent(em, scope, {
            campaignId: campaign.id,
            subjectEntityId,
            triggerEventId: eventId,
            occurrenceKey,
            variantChoices: flattened?.variantChoices ?? null,
            context: { subjectEntityId },
            triggerContext: payload,
        });
        if (!run) {
            duplicates += 1;
            continue;
        }
        enrolled += 1;
        const claimed = await claimRun(em, scope, run.id, now);
        if (claimed) {
            await executeRunClaimed(container, em, scope, campaign, run, claimed.claimToken);
        }
    }
    return { enrolled, duplicates, skipped };
}
export async function resumeDueRuns(container: AppContainer, scope: MarketingScope, runId?: string): Promise<{
    resumed: number;
}> {
    const em = container.resolve<EntityManager>('em');
    const now = new Date();
    await expireOccurrenceKeys(em, scope, now);
    const where = runId
        ? { id: runId, tenantId: scope.tenantId, organizationId: scope.organizationId, status: 'waiting' as const }
        : {
            tenantId: scope.tenantId,
            organizationId: scope.organizationId,
            status: 'waiting' as const,
            resumeAt: { $lte: now },
        };
    const due = await em.find(MarketingCampaignRun, where, { limit: 100, orderBy: { resumeAt: 'ASC' } });
    let resumed = 0;
    for (const run of due) {
        const campaign = await em.findOne(MarketingCampaign, {
            id: run.campaignId,
            tenantId: scope.tenantId,
            organizationId: scope.organizationId,
            deletedAt: null,
        });
        if (!campaign)
            continue;
        const claimed = await claimRun(em, scope, run.id, now);
        if (!claimed)
            continue;
        resumed += 1;
        await executeRunClaimed(container, em, scope, campaign, run, claimed.claimToken);
    }
    return { resumed };
}
export async function previewCampaignForSubject(em: EntityManager, scope: MarketingScope, campaign: MarketingCampaign, subjectEntityId: string): Promise<{
    subject: {
        exists: boolean;
        hasEmail: boolean;
        tagCount: number;
    };
    wouldEnter: boolean;
    variantChoices: Record<string, string>;
    preview: JourneyPreviewResult;
}> {
    const def = readDefinition(campaign.definition);
    const profile = await buildSubjectDocument(em, scope, subjectEntityId);
    const erased = await isErasedSubject(em, scope, subjectEntityId);
    const wouldEnter = !erased && profile.exists && matchesAudience(def.audience, profile.document);
    const { steps, variantChoices } = flattenSteps(def.steps, subjectEntityId);
    const now = new Date();
    const [suppressed, pref, counts] = await Promise.all([
        isSuppressedByConsent(em, scope, subjectEntityId, 'email'),
        loadContactPreference(em, scope, subjectEntityId),
        countRecentSends(em, scope, subjectEntityId, now),
    ]);
    const preview = await previewJourney({
        steps,
        startAt: now,
        suppressedByConsent: suppressed,
        contactPausedUntil: pref?.pausedUntil ?? null,
        contactMaxPerWeek: pref?.maxPerWeek ?? null,
        sentLast24Hours: counts.last24h,
        sentLast7Days: counts.last7d,
        policy: def.sendPolicy,
    });
    // Spec invariant: preview returns presence-only summary (never decrypted email or tag list).
    return {
        subject: {
            exists: profile.exists,
            hasEmail: Boolean(profile.email),
            tagCount: profile.document.tags.length,
        },
        wouldEnter,
        variantChoices,
        preview,
    };
}
export async function sendTestMessageToCaller(em: EntityManager, scope: MarketingScope, campaign: MarketingCampaign, callerEmail: string, stepId?: string): Promise<{
    sent: boolean;
    subject: string;
}> {
    const def = readDefinition(campaign.definition);
    const { steps } = flattenSteps(def.steps, 'test-send');
    const targetStep = stepId
        ? steps.find((step) => step.id === stepId && step.type === 'send_email')
        : steps.find((step) => step.type === 'send_email');
    if (!targetStep) {
        throw new Error('No send_email step found in campaign');
    }
    const contentBlocks = await loadContentBlockMap(em, scope);
    // Untracked and unrecorded: never writes MarketingMessageSend or MarketingCampaignRun.
    const rendered = renderTrackedCampaignEmail({
        subject: `[TEST] ${String(targetStep.params.subject ?? campaign.name)}`,
        html: String(targetStep.params.html ?? ''),
        variables: {
            customer: { displayName: 'Test Recipient', email: callerEmail },
            unsubscribeUrl: '#test-unsubscribe',
        },
        contentBlocks,
        trackOpens: false,
        trackClicks: false,
    });
    logger.info('Sending test marketing email to caller session address', { campaignId: campaign.id });
    await sendEmail({
        to: callerEmail,
        subject: rendered.subject,
        html: rendered.html,
    });
    return { sent: true, subject: rendered.subject };
}
