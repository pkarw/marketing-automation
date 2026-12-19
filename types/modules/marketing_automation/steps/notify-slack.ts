import { z } from "zod";
import type { EntityManager } from "@mikro-orm/postgresql";
import { findOneWithDecryption } from "@open-mercato/shared/lib/encryption/find";
import { MarketingEcosystemConnectorConfig } from "../data/entities.js";
import { buildSlackCard } from "../lib/integrations/ecosystem.js";
import { fetchWithTimeout } from "../lib/integrations/http.js";
import { SsrfError } from "../lib/ssrf-guard.js";
import type { StepHandler } from "../lib/engine/registry.js";
import type { StepDeps } from "./deps.js";
const COLOR: Record<string, string> = {
    neutral: '#6b7280',
    success: '#16a34a',
    warning: '#d97706',
    critical: '#dc2626',
    brand: '#2563eb',
    info: '#0ea5e9',
};
const paramsSchema = z.object({
    connectorId: z.string().uuid().optional(),
    title: z.string().min(1).max(200),
    color: z.enum(['neutral', 'success', 'warning', 'critical', 'brand', 'info']).default('success'),
    fields: z.array(z.object({ label: z.string().max(80), value: z.string().max(200) })).max(6).default([]),
    ctaLabel: z.string().max(80).optional(),
    ctaUrl: z.string().max(500).optional(),
});
export const notifySlackStep: StepHandler<StepDeps> = {
    type: 'notify_slack',
    labelKey: 'marketing_automation.v10.step.notifySlack',
    descriptionKey: 'marketing_automation.v10.step.notifySlackHint',
    icon: 'message',
    paramsSchema,
    uiFields: [
        { name: 'title', kind: 'text', labelKey: 'marketing_automation.v10.slack.title', required: true },
    ],
    async execute(ctx, rawParams, deps) {
        const params = paramsSchema.parse(rawParams);
        const em = deps.em as EntityManager;
        const row = params.connectorId
            ? await findOneWithDecryption(em, MarketingEcosystemConnectorConfig, { ...deps.scope, id: params.connectorId }, undefined, deps.scope)
            : await findOneWithDecryption(em, MarketingEcosystemConnectorConfig, { ...deps.scope, connectorType: 'slack' }, undefined, deps.scope);
        if (!row?.webhookUrl || row.status !== 'connected' || row.paused) {
            return { status: 'skipped', detail: 'slack is not connected' };
        }
        const payload = buildSlackCard({
            title: params.title,
            color: COLOR[params.color] ?? COLOR.success,
            fields: params.fields,
            ctaLabel: params.ctaLabel,
            ctaUrl: params.ctaUrl,
        });
        try {
            const response = await fetchWithTimeout(row.webhookUrl, {
                method: 'POST',
                headers: { 'content-type': 'application/json' },
                body: JSON.stringify(payload),
            });
            if (!response.ok)
                return { status: 'skipped', detail: `slack http ${response.status}` };
            return { status: 'done', detail: 'slack notified' };
        }
        catch (error) {
            if (error instanceof SsrfError)
                return { status: 'skipped', detail: 'slack url blocked' };
            throw error;
        }
    },
};
