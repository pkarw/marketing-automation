import { z } from "zod";
import { registerCommand } from "@open-mercato/shared/lib/commands";
import type { CommandHandler } from "@open-mercato/shared/lib/commands";
import { buildMarketingLog, invalidMarketingPayload, readUndoPayload, requireMarketingScope, withMarketingCommandWrite, } from "./shared.js";
const CONFIG = 'smsChannel';
type ModuleConfigLike = {
    getValue<T = unknown>(moduleId: string, name: string, options?: {
        defaultValue?: T | null;
        scope?: {
            tenantId?: string | null;
            organizationId?: string | null;
        };
    }): Promise<T | null>;
    setValue?(moduleId: string, name: string, value: unknown, scope?: {
        tenantId?: string | null;
        organizationId?: string | null;
    }): Promise<unknown>;
};
const schema = z.object({
    provider: z.enum(['twilio', 'vonage', 'custom']).default('twilio'),
    senderId: z.string().max(20).default(''),
    quietHoursEnabled: z.boolean().default(true),
    quietStart: z.string().max(5).default('21:00'),
    quietEnd: z.string().max(5).default('08:00'),
});
const updateChannel: CommandHandler<Record<string, unknown>, {
    ok: true;
}> = {
    id: 'marketing_automation.channels.update',
    atomicReplay: true,
    async prepare(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const service = ctx.container.resolve<ModuleConfigLike>('moduleConfigService');
        const stored = await service.getValue('marketing_automation', CONFIG, {
            defaultValue: schema.parse({}),
            scope: { tenantId: scope.tenantId, organizationId: scope.organizationId },
        }).catch(() => schema.parse({}));
        return { before: { id: scope.organizationId, ...scope, config: stored } };
    },
    async execute(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const parsed = schema.safeParse(raw);
        if (!parsed.success)
            invalidMarketingPayload('Invalid request body');
        return withMarketingCommandWrite(ctx, async () => {
            const service = ctx.container.resolve<ModuleConfigLike>('moduleConfigService');
            if (service.setValue) {
                await service.setValue('marketing_automation', CONFIG, parsed.data, { tenantId: scope.tenantId, organizationId: scope.organizationId });
            }
            return { ok: true as const };
        });
    },
    async captureAfter(raw, _result, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const service = ctx.container.resolve<ModuleConfigLike>('moduleConfigService');
        const stored = await service.getValue('marketing_automation', CONFIG, {
            defaultValue: schema.parse({}),
            scope: { tenantId: scope.tenantId, organizationId: scope.organizationId },
        }).catch(() => schema.parse({}));
        return { id: scope.organizationId, ...scope, config: stored };
    },
    async buildLog({ snapshots, input, ctx }) {
        const scope = requireMarketingScope(ctx, input);
        return buildMarketingLog({
            actionKey: 'marketing_automation.audit.channels.update',
            actionFallback: 'Update SMS channel settings',
            resourceKind: 'marketing_automation.sms_channel',
            resourceId: scope.organizationId,
            tenantId: scope.tenantId,
            organizationId: scope.organizationId,
            snapshotBefore: snapshots.before,
            snapshotAfter: snapshots.after,
            undo: { before: snapshots.before, after: snapshots.after },
        });
    },
    async undo({ logEntry, ctx }) {
        const before = readUndoPayload<{
            before?: {
                tenantId: string;
                organizationId: string;
                config: unknown;
            };
        }>(logEntry)?.before;
        if (!before)
            return;
        await withMarketingCommandWrite(ctx, async () => {
            const service = ctx.container.resolve<ModuleConfigLike>('moduleConfigService');
            if (service.setValue) {
                await service.setValue('marketing_automation', CONFIG, before.config, { tenantId: before.tenantId, organizationId: before.organizationId });
            }
        });
    },
    async redo({ input, ctx }) {
        return updateChannel.execute(input, ctx);
    },
};
registerCommand(updateChannel);
