import { z } from "zod";
import { registerCommand } from "@open-mercato/shared/lib/commands";
import type { CommandHandler } from "@open-mercato/shared/lib/commands";
import { findOneWithDecryption } from "@open-mercato/shared/lib/encryption/find";
import { MarketingPlaybookInstall } from "../data/entities.js";
import { dryRunBlueprint, exportTenantBlueprint, installPlaybook, uninstallPlaybook } from "../lib/playbooks.js";
import { generateVapidKeys, generateVerifyToken, saveWebPushCredentials, saveWhatsappCredentials, saveWebhookSigningSecret, } from "../lib/omnichannel-credentials.js";
import { pruneGonePushSubscription, savePortalMessageAdmin, savePushSubscription, syncWhatsappTemplates, verifyWhatsappConnection, } from "../lib/omnichannel.js";
import { sendTestWebhook } from "../lib/developers.js";
import { applyAimdOverride, recordSlaSnapshot } from "../lib/sla-console.js";
import { actorUserId, buildMarketingLog, invalidMarketingPayload, readUndoPayload, requireMarketingScope, withMarketingCommandWrite, } from "./shared.js";
const installSchema = z.object({
    playbookId: z.string().min(1).max(80),
    salesChannelId: z.string().uuid().nullable().optional(),
});
const uninstallSchema = z.object({ installId: z.string().uuid(), confirm: z.literal(true) });
const importSchema = z.object({ document: z.unknown(), salesChannelId: z.string().uuid().nullable().optional() });
const exportSchema = z.object({ name: z.string().min(1).max(120), industry: z.enum(['ecommerce', 'b2b', 'saas', 'retail']) });
const whatsappSaveSchema = z.object({
    salesChannelId: z.string().uuid().nullable().optional(),
    wabaId: z.string().min(1).max(80),
    phoneNumberId: z.string().min(1).max(80),
    accessToken: z.string().min(8).max(500),
    appSecret: z.string().min(8).max(200),
    verifyToken: z.string().min(8).max(200).optional(),
});
const webPushSaveSchema = z.object({
    salesChannelId: z.string().uuid().nullable().optional(),
    mailto: z.string().min(3).max(200),
    publicKey: z.string().min(8).max(500).optional(),
    privateKey: z.string().min(8).max(800).optional(),
    serviceWorker: z.boolean().default(true),
});
const portalMessageSchema = z.object({
    title: z.string().min(1).max(200),
    body: z.string().min(1).max(2000),
    format: z.enum(['banner', 'slide_in', 'modal', 'classic']),
    slot: z.enum(['portal:home:before', 'portal:dashboard:before', 'portal:dashboard:after', 'portal:dashboard:sections']),
    ctaLabel: z.string().max(80).nullable().optional(),
    ctaUrl: z.string().max(500).nullable().optional(),
    frequencySession: z.number().int().min(1).max(10).optional(),
    frequencyDay: z.number().int().min(1).max(20).optional(),
    frequencyWeek: z.number().int().min(1).max(50).optional(),
    hideAfterCta: z.boolean().optional(),
    startsAt: z.string().nullable().optional(),
    expiresAt: z.string().nullable().optional(),
    styleVariant: z.string().max(40).nullable().optional(),
});
const webhookTestSchema = z.object({ eventId: z.string().min(1), presetId: z.string().optional(), url: z.string().url() });
const overrideSchema = z.object({
    channel: z.enum(['email', 'sms', 'whatsapp', 'web_push', 'in_app']),
    ratePercent: z.number().int().min(1).max(100),
    reason: z.string().min(3).max(500),
    expiresInMinutes: z.number().int().min(15).max(24 * 60).nullable().optional(),
    confirm: z.literal(true),
});
async function logFor(actionKey: string, resourceKind: string, snapshots: {
    before?: unknown;
    after?: unknown;
}, input: unknown, ctx: {
    auth?: {
        tenantId?: string | null;
        orgId?: string | null;
    } | null;
}) {
    const scope = requireMarketingScope(ctx, input);
    return buildMarketingLog({
        actionKey,
        actionFallback: actionKey,
        resourceKind,
        resourceId: scope.organizationId,
        tenantId: scope.tenantId,
        organizationId: scope.organizationId,
        snapshotBefore: snapshots.before,
        snapshotAfter: snapshots.after,
        undo: { before: snapshots.before, after: snapshots.after },
    });
}
const installPlaybookCmd: CommandHandler<Record<string, unknown>, unknown> = {
    id: 'marketing_automation.playbooks.install',
    atomicReplay: true,
    async prepare(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        return { before: { id: scope.organizationId, ...scope } };
    },
    async execute(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const parsed = installSchema.safeParse(raw);
        if (!parsed.success)
            invalidMarketingPayload();
        return withMarketingCommandWrite(ctx, (em) => installPlaybook(em, scope, { ...parsed.data, actor: actorUserId(ctx) }));
    },
    async captureAfter(_raw, result, ctx) {
        const scope = requireMarketingScope(ctx, _raw);
        return { id: scope.organizationId, ...scope, result };
    },
    async buildLog({ snapshots, input, ctx }) {
        return logFor('marketing_automation.audit.playbooks.install', 'marketing_automation.playbook_install', snapshots, input, ctx);
    },
    async undo({ logEntry, ctx }) {
        const id = readUndoPayload<{
            after?: {
                result?: {
                    id?: string;
                };
            };
        }>(logEntry)?.after?.result?.id;
        if (!id)
            return;
        await withMarketingCommandWrite(ctx, async (em) => {
            await uninstallPlaybook(em, requireMarketingScope(ctx, {}), id);
        });
    },
    async redo({ input, ctx }) {
        return installPlaybookCmd.execute(input, ctx);
    },
};
const uninstallPlaybookCmd: CommandHandler<Record<string, unknown>, unknown> = {
    id: 'marketing_automation.playbooks.uninstall',
    atomicReplay: true,
    async prepare(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        return { before: { id: scope.organizationId, ...scope } };
    },
    async execute(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const parsed = uninstallSchema.safeParse(raw);
        if (!parsed.success)
            invalidMarketingPayload();
        return withMarketingCommandWrite(ctx, (em) => uninstallPlaybook(em, scope, parsed.data.installId));
    },
    async captureAfter(_raw, result, ctx) {
        const scope = requireMarketingScope(ctx, _raw);
        return { id: scope.organizationId, ...scope, result };
    },
    async buildLog({ snapshots, input, ctx }) {
        return logFor('marketing_automation.audit.playbooks.uninstall', 'marketing_automation.playbook_install', snapshots, input, ctx);
    },
    async undo({ logEntry, ctx }) {
        const before = readUndoPayload<{
            before?: {
                id: string;
            };
        }>(logEntry)?.before;
        if (!before?.id)
            return;
        await withMarketingCommandWrite(ctx, async (em) => {
            const row = await findOneWithDecryption(em, MarketingPlaybookInstall, { id: before.id }, undefined, requireMarketingScope(ctx, {}));
            if (!row)
                return;
            row.status = 'installed';
            row.uninstalledAt = null;
            await em.flush();
        });
    },
    async redo({ input, ctx }) {
        return uninstallPlaybookCmd.execute(input, ctx);
    },
};
const importBlueprintCmd: CommandHandler<Record<string, unknown>, unknown> = {
    id: 'marketing_automation.blueprints.import',
    atomicReplay: true,
    async prepare(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        return { before: { id: scope.organizationId, ...scope } };
    },
    async execute(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const parsed = importSchema.safeParse(raw);
        if (!parsed.success)
            invalidMarketingPayload();
        const validated = dryRunBlueprint(parsed.data.document);
        if (!validated.ok)
            invalidMarketingPayload(validated.errors.join('; '));
        return withMarketingCommandWrite(ctx, (em) => installPlaybook(em, scope, {
            playbookId: validated.document.name,
            salesChannelId: parsed.data.salesChannelId ?? null,
            actor: actorUserId(ctx),
            blueprint: validated.document,
        }));
    },
    async captureAfter(_raw, result, ctx) {
        const scope = requireMarketingScope(ctx, _raw);
        return { id: scope.organizationId, ...scope, result };
    },
    async buildLog({ snapshots, input, ctx }) {
        return logFor('marketing_automation.audit.blueprints.import', 'marketing_automation.playbook_install', snapshots, input, ctx);
    },
    async undo() { },
    async redo({ input, ctx }) {
        return importBlueprintCmd.execute(input, ctx);
    },
};
const exportBlueprintCmd: CommandHandler<Record<string, unknown>, unknown> = {
    id: 'marketing_automation.blueprints.export',
    atomicReplay: true,
    async prepare(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        return { before: { id: scope.organizationId, ...scope } };
    },
    async execute(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const parsed = exportSchema.safeParse(raw);
        if (!parsed.success)
            invalidMarketingPayload();
        return withMarketingCommandWrite(ctx, (em) => exportTenantBlueprint(em, scope, parsed.data.name, parsed.data.industry));
    },
    async captureAfter(_raw, result, ctx) {
        const scope = requireMarketingScope(ctx, _raw);
        return { id: scope.organizationId, ...scope, result };
    },
    async buildLog({ snapshots, input, ctx }) {
        return logFor('marketing_automation.audit.blueprints.export', 'marketing_automation.blueprint', snapshots, input, ctx);
    },
    async undo() { },
    async redo({ input, ctx }) {
        return exportBlueprintCmd.execute(input, ctx);
    },
};
const saveWhatsappCmd: CommandHandler<Record<string, unknown>, unknown> = {
    id: 'marketing_automation.whatsapp.save',
    atomicReplay: true,
    async prepare(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        return { before: { id: scope.organizationId, ...scope } };
    },
    async execute(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const parsed = whatsappSaveSchema.safeParse(raw);
        if (!parsed.success)
            invalidMarketingPayload();
        return withMarketingCommandWrite(ctx, async (em) => {
            const verifyToken = parsed.data.verifyToken ?? generateVerifyToken();
            const connectionRef = await saveWhatsappCredentials(em, scope, { ...parsed.data, verifyToken });
            return { connectionRef, verifyTokenMask: `••••••••${verifyToken.slice(-4)}` };
        });
    },
    async captureAfter(_raw, result, ctx) {
        const scope = requireMarketingScope(ctx, _raw);
        return { id: scope.organizationId, ...scope, result };
    },
    async buildLog({ snapshots, input, ctx }) {
        return logFor('marketing_automation.audit.whatsapp.save', 'marketing_automation.whatsapp', snapshots, input, ctx);
    },
    async undo() { },
    async redo({ input, ctx }) {
        return saveWhatsappCmd.execute(input, ctx);
    },
};
const verifyWhatsappCmd: CommandHandler<Record<string, unknown>, unknown> = {
    id: 'marketing_automation.whatsapp.verify',
    atomicReplay: true,
    async prepare(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        return { before: { id: scope.organizationId, ...scope } };
    },
    async execute(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        return withMarketingCommandWrite(ctx, (em) => verifyWhatsappConnection(em, scope, (raw.salesChannelId as string | null) ?? null));
    },
    async captureAfter(_raw, result, ctx) {
        const scope = requireMarketingScope(ctx, _raw);
        return { id: scope.organizationId, ...scope, result };
    },
    async buildLog({ snapshots, input, ctx }) {
        return logFor('marketing_automation.audit.whatsapp.verify', 'marketing_automation.whatsapp', snapshots, input, ctx);
    },
    async undo() { },
    async redo({ input, ctx }) {
        return verifyWhatsappCmd.execute(input, ctx);
    },
};
const syncWhatsappCmd: CommandHandler<Record<string, unknown>, unknown> = {
    id: 'marketing_automation.whatsapp.sync',
    atomicReplay: true,
    async prepare(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        return { before: { id: scope.organizationId, ...scope } };
    },
    async execute(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        return withMarketingCommandWrite(ctx, (em) => syncWhatsappTemplates(em, scope, (raw.salesChannelId as string | null) ?? null));
    },
    async captureAfter(_raw, result, ctx) {
        const scope = requireMarketingScope(ctx, _raw);
        return { id: scope.organizationId, ...scope, result };
    },
    async buildLog({ snapshots, input, ctx }) {
        return logFor('marketing_automation.audit.whatsapp.sync', 'marketing_automation.whatsapp', snapshots, input, ctx);
    },
    async undo() { },
    async redo({ input, ctx }) {
        return syncWhatsappCmd.execute(input, ctx);
    },
};
const saveWebPushCmd: CommandHandler<Record<string, unknown>, unknown> = {
    id: 'marketing_automation.web_push.save',
    atomicReplay: true,
    async prepare(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        return { before: { id: scope.organizationId, ...scope } };
    },
    async execute(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const parsed = webPushSaveSchema.safeParse(raw);
        if (!parsed.success)
            invalidMarketingPayload();
        return withMarketingCommandWrite(ctx, async (em) => {
            const keys = parsed.data.publicKey && parsed.data.privateKey
                ? { publicKey: parsed.data.publicKey, privateKey: parsed.data.privateKey }
                : generateVapidKeys();
            const connectionRef = await saveWebPushCredentials(em, scope, {
                salesChannelId: parsed.data.salesChannelId ?? null,
                mailto: parsed.data.mailto,
                publicKey: keys.publicKey,
                privateKey: keys.privateKey,
                serviceWorker: parsed.data.serviceWorker,
            });
            return { connectionRef, publicKey: keys.publicKey };
        });
    },
    async captureAfter(_raw, result, ctx) {
        const scope = requireMarketingScope(ctx, _raw);
        return { id: scope.organizationId, ...scope, result };
    },
    async buildLog({ snapshots, input, ctx }) {
        return logFor('marketing_automation.audit.web_push.save', 'marketing_automation.web_push', snapshots, input, ctx);
    },
    async undo() { },
    async redo({ input, ctx }) {
        return saveWebPushCmd.execute(input, ctx);
    },
};
const savePortalMessageCmd: CommandHandler<Record<string, unknown>, unknown> = {
    id: 'marketing_automation.portal_messages.save',
    atomicReplay: true,
    async prepare(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        return { before: { id: scope.organizationId, ...scope } };
    },
    async execute(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const parsed = portalMessageSchema.safeParse(raw);
        if (!parsed.success)
            invalidMarketingPayload();
        return withMarketingCommandWrite(ctx, (em) => savePortalMessageAdmin(em, scope, parsed.data));
    },
    async captureAfter(_raw, result, ctx) {
        const scope = requireMarketingScope(ctx, _raw);
        return { id: scope.organizationId, ...scope, result };
    },
    async buildLog({ snapshots, input, ctx }) {
        return logFor('marketing_automation.audit.portal_messages.save', 'marketing_automation.portal_message', snapshots, input, ctx);
    },
    async undo() { },
    async redo({ input, ctx }) {
        return savePortalMessageCmd.execute(input, ctx);
    },
};
const prunePushCmd: CommandHandler<Record<string, unknown>, unknown> = {
    id: 'marketing_automation.web_push.prune',
    atomicReplay: true,
    async prepare(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        return { before: { id: scope.organizationId, ...scope } };
    },
    async execute(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const endpoint = typeof raw.endpoint === 'string' ? raw.endpoint : '';
        if (!endpoint)
            invalidMarketingPayload();
        return withMarketingCommandWrite(ctx, (em) => pruneGonePushSubscription(em, scope, endpoint));
    },
    async captureAfter(_raw, result, ctx) {
        const scope = requireMarketingScope(ctx, _raw);
        return { id: scope.organizationId, ...scope, result };
    },
    async buildLog({ snapshots, input, ctx }) {
        return logFor('marketing_automation.audit.web_push.prune', 'marketing_automation.push_subscription', snapshots, input, ctx);
    },
    async undo() { },
    async redo({ input, ctx }) {
        return prunePushCmd.execute(input, ctx);
    },
};
const saveWebhookSecretCmd: CommandHandler<Record<string, unknown>, unknown> = {
    id: 'marketing_automation.webhooks.save_secret',
    atomicReplay: true,
    async prepare(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        return { before: { id: scope.organizationId, ...scope } };
    },
    async execute(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const secret = typeof raw.secret === 'string' ? raw.secret : '';
        if (secret.length < 8)
            invalidMarketingPayload();
        return withMarketingCommandWrite(ctx, async (em) => ({ connectionRef: await saveWebhookSigningSecret(em, scope, secret) }));
    },
    async captureAfter(_raw, result, ctx) {
        const scope = requireMarketingScope(ctx, _raw);
        return { id: scope.organizationId, ...scope, result };
    },
    async buildLog({ snapshots, input, ctx }) {
        return logFor('marketing_automation.audit.webhooks.save_secret', 'marketing_automation.webhook', snapshots, input, ctx);
    },
    async undo() { },
    async redo({ input, ctx }) {
        return saveWebhookSecretCmd.execute(input, ctx);
    },
};
const testWebhookCmd: CommandHandler<Record<string, unknown>, unknown> = {
    id: 'marketing_automation.webhooks.test',
    atomicReplay: true,
    async prepare(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        return { before: { id: scope.organizationId, ...scope } };
    },
    async execute(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const parsed = webhookTestSchema.safeParse(raw);
        if (!parsed.success)
            invalidMarketingPayload();
        return withMarketingCommandWrite(ctx, (em) => sendTestWebhook(em, scope, parsed.data));
    },
    async captureAfter(_raw, result, ctx) {
        const scope = requireMarketingScope(ctx, _raw);
        return { id: scope.organizationId, ...scope, result };
    },
    async buildLog({ snapshots, input, ctx }) {
        return logFor('marketing_automation.audit.webhooks.test', 'marketing_automation.webhook', snapshots, input, ctx);
    },
    async undo() { },
    async redo({ input, ctx }) {
        return testWebhookCmd.execute(input, ctx);
    },
};
const snapshotSlaCmd: CommandHandler<Record<string, unknown>, unknown> = {
    id: 'marketing_automation.sla.snapshot',
    atomicReplay: true,
    async prepare(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        return { before: { id: scope.organizationId, ...scope } };
    },
    async execute(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        return withMarketingCommandWrite(ctx, (em) => recordSlaSnapshot(em, scope));
    },
    async captureAfter(_raw, result, ctx) {
        const scope = requireMarketingScope(ctx, _raw);
        return { id: scope.organizationId, ...scope, result };
    },
    async buildLog({ snapshots, input, ctx }) {
        return logFor('marketing_automation.audit.sla.snapshot', 'marketing_automation.sla', snapshots, input, ctx);
    },
    async undo() { },
    async redo({ input, ctx }) {
        return snapshotSlaCmd.execute(input, ctx);
    },
};
const overrideAimdCmd: CommandHandler<Record<string, unknown>, unknown> = {
    id: 'marketing_automation.sla.override',
    atomicReplay: true,
    async prepare(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        return { before: { id: scope.organizationId, ...scope } };
    },
    async execute(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const parsed = overrideSchema.safeParse(raw);
        if (!parsed.success)
            invalidMarketingPayload();
        return applyAimdOverride(scope, parsed.data);
    },
    async captureAfter(_raw, result, ctx) {
        const scope = requireMarketingScope(ctx, _raw);
        return { id: scope.organizationId, ...scope, result };
    },
    async buildLog({ snapshots, input, ctx }) {
        return logFor('marketing_automation.audit.sla.override', 'marketing_automation.sla', snapshots, input, ctx);
    },
    async undo() { },
    async redo({ input, ctx }) {
        return overrideAimdCmd.execute(input, ctx);
    },
};
const subscribePushCmd: CommandHandler<Record<string, unknown>, unknown> = {
    id: 'marketing_automation.web_push.subscribe',
    atomicReplay: true,
    async prepare(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        return { before: { id: scope.organizationId, ...scope } };
    },
    async execute(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const customerId = typeof raw.customerId === 'string' ? raw.customerId : '';
        const endpoint = typeof raw.endpoint === 'string' ? raw.endpoint : '';
        const p256dh = typeof raw.p256dh === 'string' ? raw.p256dh : '';
        const auth = typeof raw.auth === 'string' ? raw.auth : '';
        if (!customerId || !endpoint || !p256dh || !auth)
            invalidMarketingPayload();
        return withMarketingCommandWrite(ctx, (em) => savePushSubscription(em, scope, {
            customerId, endpoint, p256dh, auth,
            email: typeof raw.email === 'string' ? raw.email : null,
            browserFamily: typeof raw.browserFamily === 'string' ? raw.browserFamily : null,
            deviceClass: typeof raw.deviceClass === 'string' ? raw.deviceClass : null,
        }));
    },
    async captureAfter(_raw, result, ctx) {
        const scope = requireMarketingScope(ctx, _raw);
        return { id: scope.organizationId, ...scope, result };
    },
    async buildLog({ snapshots, input, ctx }) {
        return logFor('marketing_automation.audit.web_push.subscribe', 'marketing_automation.push_subscription', snapshots, input, ctx);
    },
    async undo() { },
    async redo({ input, ctx }) {
        return subscribePushCmd.execute(input, ctx);
    },
};
registerCommand(installPlaybookCmd);
registerCommand(uninstallPlaybookCmd);
registerCommand(importBlueprintCmd);
registerCommand(exportBlueprintCmd);
registerCommand(saveWhatsappCmd);
registerCommand(verifyWhatsappCmd);
registerCommand(syncWhatsappCmd);
registerCommand(saveWebPushCmd);
registerCommand(savePortalMessageCmd);
registerCommand(prunePushCmd);
registerCommand(saveWebhookSecretCmd);
registerCommand(testWebhookCmd);
registerCommand(snapshotSlaCmd);
registerCommand(overrideAimdCmd);
registerCommand(subscribePushCmd);
