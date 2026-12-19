import { z } from "zod";
import { registerCommand } from "@open-mercato/shared/lib/commands";
import type { CommandHandler } from "@open-mercato/shared/lib/commands";
import { CrudHttpError } from "@open-mercato/shared/lib/crud/errors";
import { sendEmail } from "@open-mercato/shared/lib/email/send";
import { resolveDefaultEmailFromAddress } from "@open-mercato/shared/lib/email/config";
import { createLogger } from "@open-mercato/shared/lib/logger";
import { reportError } from "@open-mercato/telemetry";
import { findOneWithDecryption } from "@open-mercato/shared/lib/encryption/find";
import { MarketingCampaign } from "../data/entities.js";
import { readDefinition } from "../lib/dispatcher.js";
import { locateStep } from "../lib/canvas/step-tree.js";
import { getMarketingStep } from "../lib/engine/registry.js";
import { DEFAULT_RECOMMENDATION_COUNT, compileStepDocument, renderEmail } from "../steps/send-email.js";
import { loadProductUrlTemplate, recommendForSubject, referencesRecommendations, renderRecommendationsHtml, } from "../lib/recommendations.js";
import { buildSubjectDocument } from "../lib/subject-document.js";
import { renderValuesFromDocument } from "../lib/render-values.js";
import { resolvePreferencesUrl } from "../lib/preferences-link.js";
import { loadTierThresholds } from "../lib/tiers.js";
import { redactEmails } from "../lib/redact.js";
import { applyContentBlocks, loadContentBlocks, referencedBlockKeys } from "../lib/content-blocks.js";
import type { AutomationContext } from "../lib/engine/types.js";
import { broadcastConfigSchema } from "../lib/email/schema.js";
import { formatBroadcastFrom } from "../lib/broadcast/from-address.js";
import { assertPublicHttpUrl, SsrfError } from "../lib/ssrf-guard.js";
import { interpolate } from "../lib/interpolate.js";
import { resolveWebhookSecret } from "../lib/webhook-secrets.js";
import { fetchPublicHttp } from "../lib/safe-fetch.js";
import { actorUserId, buildMarketingLog, invalidMarketingPayload, requireMarketingScope, withMarketingCommandWrite, } from "./shared.js";
const logger = createLogger('marketing_automation');
function applyTestVariant(broadcastConfig: unknown, variantId: string | undefined): {
    subject?: string;
    from?: string;
    error?: boolean;
} {
    const parsed = broadcastConfigSchema.safeParse(broadcastConfig ?? {});
    const config = parsed.success ? parsed.data : null;
    const variant = variantId ? config?.abTest?.variants.find((entry) => entry.id === variantId) : undefined;
    if (variantId && !variant?.subject)
        return { error: true };
    const from = formatBroadcastFrom({
        fromName: variant?.fromName ?? config?.fromName,
        fromEmail: variant?.fromEmail,
        defaultFromEmail: resolveDefaultEmailFromAddress(),
    });
    return { ...(variant?.subject ? { subject: variant.subject } : {}), ...(from ? { from } : {}) };
}
const testSendSchema = z.object({
    campaignId: z.string().uuid(),
    stepId: z.string().min(1),
    variantId: z.string().optional(),
    subjectEntityId: z.string().uuid().optional(),
    recipient: z.string().email(),
    mayReadSubject: z.boolean().optional(),
});
const testSend: CommandHandler<Record<string, unknown>, Record<string, unknown>> = {
    id: 'marketing_automation.operations.test_send',
    atomicReplay: true,
    async execute(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const parsed = testSendSchema.safeParse(raw);
        if (!parsed.success)
            invalidMarketingPayload('Invalid request body');
        return withMarketingCommandWrite(ctx, async (em) => {
            const campaign = await findOneWithDecryption(em, MarketingCampaign, { id: parsed.data.campaignId, ...scope, deletedAt: null }, undefined, scope);
            if (!campaign)
                throw new CrudHttpError(404, { error: 'Not found' });
            const definition = readDefinition(campaign);
            const located = locateStep(definition.steps, parsed.data.stepId);
            if (!located)
                throw new CrudHttpError(404, { error: 'Step not found' });
            const handler = getMarketingStep(located.step.type);
            if (handler?.channel !== 'email') {
                throw new CrudHttpError(400, { error: 'Only email steps can be test sent', code: 'marketing_automation.errors.testSendNotEmail' });
            }
            const params = handler.paramsSchema.safeParse(located.step.params);
            if (!params.success) {
                throw new CrudHttpError(400, { error: 'This step is not filled in yet', code: 'marketing_automation.validation.invalidStepParams' });
            }
            const now = new Date();
            const tierThresholds = await loadTierThresholds(ctx.container, scope);
            const subject = parsed.data.subjectEntityId && parsed.data.mayReadSubject
                ? await buildSubjectDocument(em, parsed.data.subjectEntityId, scope, {}, now, { tierThresholds })
                : null;
            const context: AutomationContext = {
                tenantId: scope.tenantId,
                organizationId: scope.organizationId,
                eventId: 'marketing_automation.test_send',
                occurredAt: now.toISOString(),
                dispatchDepth: 1,
                subjectEntityId: subject?.customer?.id ?? null,
                campaignId: campaign.id,
                trigger: {},
            };
            const variant = applyTestVariant(campaign.broadcastConfig, parsed.data.variantId);
            if (variant.error)
                throw new CrudHttpError(400, { error: 'Unknown variant', code: 'marketing_automation.validation.unknownVariant' });
            const authored = await compileStepDocument(em, scope, params.data as {
                subject: string;
                bodyHtml?: string;
                emailDocument?: Parameters<typeof compileStepDocument>[2]['emailDocument'];
            }, subject?.customer?.locale ?? null);
            const stepParams = {
                ...(params.data as {
                    subject: string;
                    bodyHtml: string;
                    bodyText?: string;
                }),
                subject: variant.subject ?? authored.subject,
                bodyHtml: authored.bodyHtml,
            };
            const [blocks, preferencesLink] = await Promise.all([
                loadContentBlocks(em, scope, referencedBlockKeys(stepParams.bodyHtml)),
                resolvePreferencesUrl(em, scope),
            ]);
            const bodyWithBlocks = applyContentBlocks(stepParams.bodyHtml, blocks);
            let recommendationsHtml = '';
            if (referencesRecommendations(bodyWithBlocks)) {
                const [items, urlTemplate] = await Promise.all([
                    recommendForSubject(em, scope, context.subjectEntityId ?? null, DEFAULT_RECOMMENDATION_COUNT),
                    loadProductUrlTemplate(ctx.container, scope),
                ]);
                recommendationsHtml = renderRecommendationsHtml(items, { urlTemplate });
            }
            const rendered = renderEmail({ ...stepParams, track: false }, context, { blocks, recommendationsHtml, values: renderValuesFromDocument(subject), preferencesUrl: preferencesLink });
            try {
                await sendEmail({
                    to: parsed.data.recipient,
                    ...rendered,
                    ...(variant.from ? { from: variant.from } : {}),
                    tenantId: scope.tenantId,
                    organizationId: scope.organizationId,
                });
            }
            catch (error) {
                const original = error instanceof Error ? error.message : String(error);
                if (original.includes('SYSTEM_EMAIL_CHANNEL_NOT_CONFIGURED')) {
                    logger.warn('marketing test send has no email channel to use', { campaignId: campaign.id });
                    throw new CrudHttpError(400, { error: 'No email channel is configured', code: 'marketing_automation.errors.emailChannelMissing' });
                }
                logger.error('[internal] marketing test send failed', { campaignId: campaign.id, stepId: parsed.data.stepId, error: original });
                reportError(error, {
                    module: 'marketing_automation',
                    code: 'marketing_automation.test_send_failed',
                    attributes: { campaignId: campaign.id },
                });
                throw new CrudHttpError(502, { error: redactEmails(original), code: 'marketing_automation.errors.testSendFailed' });
            }
            return {
                sent: true,
                to: parsed.data.recipient,
                stepId: parsed.data.stepId,
                subject: rendered.subject,
                ...(parsed.data.variantId ? { variantId: parsed.data.variantId } : {}),
                campaignId: campaign.id,
            };
        });
    },
    async captureAfter(raw, result, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        return { id: String(raw.campaignId ?? scope.organizationId), ...scope, result };
    },
    async buildLog({ snapshots, input, ctx }) {
        const scope = requireMarketingScope(ctx, input);
        return buildMarketingLog({
            actionKey: 'marketing_automation.audit.operations.test_send',
            actionFallback: 'Send test email',
            resourceKind: 'marketing_automation.campaign',
            resourceId: String(input.campaignId ?? scope.organizationId),
            tenantId: scope.tenantId,
            organizationId: scope.organizationId,
            snapshotAfter: snapshots.after,
            undo: { after: snapshots.after, compensation: 'email_already_sent' },
        });
    },
    async undo({ logEntry }) {
        void logEntry;
    },
    async redo({ input, ctx }) {
        return testSend.execute(input, ctx);
    },
};
const webhookSchema = z.object({
    method: z.enum(['GET', 'POST', 'PUT', 'PATCH']).default('POST'),
    url: z.string().min(1),
    headers: z.record(z.string(), z.string()).default({}),
    body: z.unknown().optional(),
    auth: z.object({
        type: z.enum(['none', 'bearer', 'api_key', 'basic']).default('none'),
        secretName: z.string().max(80).optional(),
        headerName: z.string().max(80).optional(),
    }).optional(),
});
function applyAuth(headers: Record<string, string>, auth: z.infer<typeof webhookSchema>['auth']) {
    if (!auth || auth.type === 'none' || !auth.secretName)
        return headers;
    const secret = resolveWebhookSecret(auth.secretName);
    if (!secret)
        return headers;
    if (auth.type === 'bearer')
        headers.authorization = `Bearer ${secret}`;
    if (auth.type === 'basic')
        headers.authorization = `Basic ${Buffer.from(secret).toString('base64')}`;
    if (auth.type === 'api_key')
        headers[auth.headerName || 'x-api-key'] = secret;
    return headers;
}
const webhookTest: CommandHandler<Record<string, unknown>, {
    status: number;
    body: string;
}> = {
    id: 'marketing_automation.operations.webhook_test',
    atomicReplay: true,
    async execute(raw, ctx) {
        requireMarketingScope(ctx, raw);
        const parsed = webhookSchema.safeParse(raw);
        if (!parsed.success)
            invalidMarketingPayload('Invalid request body');
        const url = interpolate(parsed.data.url, { customer: { firstName: 'Ada' } }, 'text');
        try {
            await assertPublicHttpUrl(url);
        }
        catch (error) {
            if (error instanceof SsrfError)
                throw new CrudHttpError(400, { error: 'Webhook URL is blocked' });
            throw error;
        }
        const headers = applyAuth({ 'content-type': 'application/json', ...parsed.data.headers }, parsed.data.auth);
        try {
            const response = await fetchPublicHttp(url, {
                method: parsed.data.method,
                headers,
                body: parsed.data.method === 'GET' ? undefined : JSON.stringify(parsed.data.body ?? {}),
            });
            const text = await response.text();
            return { status: response.status, body: text.slice(0, 4000) };
        }
        catch (error) {
            if (error instanceof SsrfError)
                throw new CrudHttpError(400, { error: 'Webhook URL is blocked' });
            throw new CrudHttpError(502, { error: 'Webhook request failed' });
        }
    },
    async captureAfter(raw, result, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        return { id: scope.organizationId, ...scope, result };
    },
    async buildLog({ snapshots, input, ctx }) {
        const scope = requireMarketingScope(ctx, input);
        return buildMarketingLog({
            actionKey: 'marketing_automation.audit.operations.webhook_test',
            actionFallback: 'Send test webhook',
            resourceKind: 'marketing_automation.webhook_test',
            resourceId: scope.organizationId,
            tenantId: scope.tenantId,
            organizationId: scope.organizationId,
            snapshotAfter: snapshots.after,
            undo: { after: snapshots.after, compensation: 'webhook_already_dispatched' },
        });
    },
    async undo({ logEntry }) {
        void logEntry;
    },
    async redo({ input, ctx }) {
        return webhookTest.execute(input, ctx);
    },
};
const pushTest: CommandHandler<Record<string, unknown>, Record<string, unknown>> = {
    id: 'marketing_automation.operations.push_test',
    atomicReplay: true,
    async execute(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const userId = typeof raw.userId === 'string' ? raw.userId : actorUserId(ctx);
        return withMarketingCommandWrite(ctx, async (em) => {
            const { USER_DEVICES } = await import("../lib/external/tables.js");
            let devices = 0;
            try {
                const rows = await em.execute<Array<{
                    id: string;
                }>>(`select id from ${USER_DEVICES} where user_id = ? and tenant_id = ? limit 5`, [userId, scope.tenantId]);
                devices = rows.length;
            }
            catch {
                devices = 0;
            }
            if (devices === 0) {
                throw new CrudHttpError(409, { ok: false, code: 'marketing_automation.push.noDevice', error: 'No registered device' });
            }
            try {
                const { sendCustomPush } = await import("@open-mercato/core/modules/push_notifications/lib/send-custom-push");
                const result = await sendCustomPush({
                    resolve: (name) => ctx.container.resolve(name),
                    tenantId: scope.tenantId,
                    organizationId: scope.organizationId,
                    userId,
                    title: String(raw.title ?? 'Open Mercato test').slice(0, 65),
                    body: String(raw.body ?? 'Staff push test').slice(0, 160),
                    data: { url: '/backend/marketing/campaigns', entityType: 'test', entityId: userId },
                });
                return { ok: true, enqueued: result.enqueued };
            }
            catch (error) {
                throw new CrudHttpError(500, { ok: false, error: error instanceof Error ? error.message : 'Push failed' });
            }
        });
    },
    async captureAfter(raw, result, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        return { id: scope.organizationId, ...scope, result };
    },
    async buildLog({ snapshots, input, ctx }) {
        const scope = requireMarketingScope(ctx, input);
        return buildMarketingLog({
            actionKey: 'marketing_automation.audit.operations.push_test',
            actionFallback: 'Send test push',
            resourceKind: 'marketing_automation.push_test',
            resourceId: scope.organizationId,
            tenantId: scope.tenantId,
            organizationId: scope.organizationId,
            snapshotAfter: snapshots.after,
            undo: { after: snapshots.after, compensation: 'push_already_dispatched' },
        });
    },
    async undo({ logEntry }) {
        void logEntry;
    },
    async redo({ input, ctx }) {
        return pushTest.execute(input, ctx);
    },
};
registerCommand(testSend);
registerCommand(webhookTest);
registerCommand(pushTest);
