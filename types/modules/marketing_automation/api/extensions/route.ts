import { NextResponse } from "next/server";
import type { EntityManager } from "@mikro-orm/postgresql";
import { z } from "zod";
import { createRequestContainer } from "@open-mercato/shared/lib/di/container";
import { requireMarketingScope } from "../../lib/integrations/scope.js";
import { MarketingCampaign, MarketingEmailTemplate, MarketingSdkExtensionOverride } from "../../data/entities.js";
import { getRegistryErrors, listRegisteredChannelProviders, listRegisteredEmailBlocks, listRegisteredSegmentSources, listRegisteredSteps, } from "../../lib/sdk/registry.js";
export const metadata = {
    GET: { requireAuth: true, requireFeatures: ['marketing_automation.extensions.view'] },
    PATCH: { requireAuth: true, requireFeatures: ['marketing_automation.integrations.manage'] },
};
export async function GET(req: Request) {
    const ctx = await requireMarketingScope(req);
    if ('error' in ctx)
        return ctx.error;
    const em = (await createRequestContainer()).resolve<EntityManager>('em');
    const overrides = await em.find(MarketingSdkExtensionOverride, ctx.scope);
    const enabled = new Map(overrides.map((row) => [row.extensionId, row.enabled]));
    const errors = getRegistryErrors();
    const campaigns = await em.find(MarketingCampaign, { ...ctx.scope, deletedAt: null });
    const templates = await em.find(MarketingEmailTemplate, { ...ctx.scope, deletedAt: null });
    const used = new Map<string, {
        campaigns: string[];
        templates: string[];
    }>();
    for (const campaign of campaigns) {
        const blob = JSON.stringify(campaign.definition ?? {});
        for (const step of listRegisteredSteps()) {
            if (blob.includes(`"type":"${step.type}"`) || blob.includes(`"type": "${step.type}"`)) {
                const current = used.get(step.type) ?? { campaigns: [], templates: [] };
                current.campaigns.push(campaign.name);
                used.set(step.type, current);
            }
        }
    }
    for (const template of templates) {
        const blob = JSON.stringify(template.document ?? {});
        for (const block of listRegisteredEmailBlocks()) {
            if (blob.includes(block.type)) {
                const current = used.get(block.type) ?? { campaigns: [], templates: [] };
                current.templates.push(template.name);
                used.set(block.type, current);
            }
        }
    }
    const items = [
        ...listRegisteredSteps().map((step) => ({
            id: step.type,
            kind: 'step' as const,
            label: step.type,
            version: step.version ?? '1.0.0',
            packageName: step.packageName ?? 'local',
            status: errors[step.type] ? 'invalid' : enabled.get(step.type) === false ? 'disabled' : 'active',
            errors: errors[step.type] ?? [],
            usage: used.get(step.type) ?? { campaigns: [], templates: [] },
        })),
        ...listRegisteredEmailBlocks().map((block) => ({
            id: block.type,
            kind: 'block' as const,
            label: block.label,
            version: block.version ?? '1.0.0',
            packageName: block.packageName ?? 'local',
            status: errors[block.type] ? 'invalid' : enabled.get(block.type) === false ? 'disabled' : 'active',
            errors: errors[block.type] ?? [],
            sanitizer: true,
            usage: used.get(block.type) ?? { campaigns: [], templates: [] },
        })),
        ...listRegisteredChannelProviders().map((channel) => ({
            id: channel.key,
            kind: 'channel' as const,
            label: channel.label,
            version: channel.version ?? '1.0.0',
            packageName: channel.packageName ?? 'local',
            status: errors[channel.key] ? 'invalid' : enabled.get(channel.key) === false ? 'disabled' : 'active',
            errors: errors[channel.key] ?? [],
            rateLimitPerSec: channel.rateLimitPerSec,
            usage: used.get(channel.key) ?? { campaigns: [], templates: [] },
        })),
        ...listRegisteredSegmentSources().map((source) => ({
            id: source.namespace,
            kind: 'segment' as const,
            label: source.label,
            version: source.version ?? '1.0.0',
            packageName: source.packageName ?? 'local',
            status: errors[source.namespace] ? 'invalid' : enabled.get(source.namespace) === false ? 'disabled' : 'active',
            errors: errors[source.namespace] ?? [],
            sqlNarrowing: source.supportsSqlNarrowing === true,
            usage: used.get(source.namespace) ?? { campaigns: [], templates: [] },
        })),
    ];
    return NextResponse.json({
        counts: {
            steps: listRegisteredSteps().length,
            blocks: listRegisteredEmailBlocks().length,
            channels: listRegisteredChannelProviders().length,
            segments: listRegisteredSegmentSources().length,
        },
        items,
    });
}
const patchSchema = z.object({
    extensionId: z.string().min(1).max(120),
    enabled: z.boolean(),
});
export async function PATCH(req: Request) {
    const ctx = await requireMarketingScope(req);
    if ('error' in ctx)
        return ctx.error;
    const parsed = patchSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success)
        return NextResponse.json({ error: 'Invalid payload' }, { status: 400 });
    const em = (await createRequestContainer()).resolve<EntityManager>('em');
    let row = await em.findOne(MarketingSdkExtensionOverride, { ...ctx.scope, extensionId: parsed.data.extensionId });
    if (!row) {
        row = em.create(MarketingSdkExtensionOverride, { ...ctx.scope, extensionId: parsed.data.extensionId, enabled: parsed.data.enabled });
        em.persist(row);
    }
    else {
        row.enabled = parsed.data.enabled;
    }
    await em.flush();
    return NextResponse.json({ ok: true });
}
