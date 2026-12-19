import { z } from "zod";
import type { EntityManager } from "@mikro-orm/postgresql";
import { findOneWithDecryption } from "@open-mercato/shared/lib/encryption/find";
import { MarketingEcosystemConnectorConfig } from "../data/entities.js";
import { buildTeamsCard } from "../lib/integrations/ecosystem.js";
import { fetchWithTimeout } from "../lib/integrations/http.js";
import { SsrfError } from "../lib/ssrf-guard.js";
import type { StepHandler } from "../lib/engine/registry.js";
import type { StepDeps } from "./deps.js";
const paramsSchema = z.object({
    connectorId: z.string().uuid().optional(),
    title: z.string().min(1).max(200),
    color: z.enum(['neutral', 'success', 'warning', 'critical', 'brand', 'info']).default('info'),
    fields: z.array(z.object({ label: z.string().max(80), value: z.string().max(200) })).max(6).default([]),
    ctaLabel: z.string().max(80).optional(),
    ctaUrl: z.string().max(500).optional(),
});
export const notifyTeamsStep: StepHandler<StepDeps> = {
    type: 'notify_teams',
    labelKey: 'marketing_automation.v10.step.notifyTeams',
    descriptionKey: 'marketing_automation.v10.step.notifyTeamsHint',
    icon: 'message',
    paramsSchema,
    uiFields: [
        { name: 'title', kind: 'text', labelKey: 'marketing_automation.v10.teams.title', required: true },
    ],
    async execute(_ctx, rawParams, deps) {
        const params = paramsSchema.parse(rawParams);
        const em = deps.em as EntityManager;
        const row = params.connectorId
            ? await findOneWithDecryption(em, MarketingEcosystemConnectorConfig, { ...deps.scope, id: params.connectorId }, undefined, deps.scope)
            : await findOneWithDecryption(em, MarketingEcosystemConnectorConfig, { ...deps.scope, connectorType: 'teams' }, undefined, deps.scope);
        if (!row?.webhookUrl || row.status !== 'connected' || row.paused) {
            return { status: 'skipped', detail: 'teams is not connected' };
        }
        const payload = buildTeamsCard({
            title: params.title,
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
                return { status: 'skipped', detail: `teams http ${response.status}` };
            return { status: 'done', detail: 'teams notified' };
        }
        catch (error) {
            if (error instanceof SsrfError)
                return { status: 'skipped', detail: 'teams url blocked' };
            throw error;
        }
    },
};
