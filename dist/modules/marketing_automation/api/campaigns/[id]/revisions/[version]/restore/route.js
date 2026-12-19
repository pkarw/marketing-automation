import { marketingErrorSchema, marketingJsonBodySchema, marketingJsonResponseSchema } from "../../../../../openapi.js";
import { z } from "zod";
import { NextResponse } from "next/server";
import { organizationScopeRequiredResponse, resolveActiveOrganizationId } from "@open-mercato/shared/lib/auth/organizationScope";
import { getAuthFromRequest } from "@open-mercato/shared/lib/auth/server";
import { createRequestContainer } from "@open-mercato/shared/lib/di/container";
import { CrudHttpError, isCrudHttpError } from "@open-mercato/shared/lib/crud/errors";
import { buildRequestCommandContext, readPathUuid } from "../../../../../shared.js";
import { MarketingCampaign } from "../../../../../../data/entities.js";
import { readRevision } from "../../../../../../lib/revisions.js";
import { findOneWithDecryption } from "@open-mercato/shared/lib/encryption/find";
import { commandJsonResponse } from "../../../../../command-route.js";
/**
 * Puts an earlier version back.
 *
 * Applied through the ORDINARY save command, carrying the campaign's current version as the expected one.
 * That is the whole design: a restore is validated, locked, audited and event-emitting exactly like a hand
 * edit, and it becomes a new version rather than rewriting history. Nothing here writes to a table.
 */
const routeMetadata = {
    POST: { requireAuth: true, requireFeatures: ['marketing_automation.campaigns.manage'] },
};
export const metadata = routeMetadata;
function readTriggers(raw) {
    if (!Array.isArray(raw))
        return [];
    return raw.flatMap((entry) => {
        if (!entry || typeof entry !== 'object')
            return [];
        const trigger = entry;
        if (trigger.kind === 'schedule') {
            const scheduleValue = trigger.scheduleValue;
            if (typeof scheduleValue !== 'string' || !scheduleValue)
                return [];
            const sweepParams = trigger.sweepParams;
            const reentry = trigger.reentryAfterDays;
            return [{
                    kind: 'schedule',
                    scheduleValue,
                    reentryAfterDays: typeof reentry === 'number' ? reentry : null,
                    sweepSource: typeof trigger.sweepSource === 'string'
                        ? trigger.sweepSource
                        : undefined,
                    sweepParams: sweepParams && typeof sweepParams === 'object' ? sweepParams : undefined,
                }];
        }
        const eventId = trigger.eventId;
        if (typeof eventId !== 'string' || !eventId)
            return [];
        const filters = trigger.filters;
        return [{
                kind: 'event',
                eventId,
                ...(filters && typeof filters === 'object' ? { filters } : {}),
            }];
    });
}
export async function POST(req) {
    const auth = await getAuthFromRequest(req);
    if (!auth?.tenantId)
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    /**
     * A scope that cannot be resolved is a 400, never a 401.
     *
     * `apiFetch` reads 401 as an expired session: it refreshes, succeeds, returns to the same page and
     * refreshes again — so answering 401 for "All organizations" did not fail, it looped for ever. The
     * resolver also recovers the actor's own organization where that is still the actor's tenant, which is
     * what keeps a super-admin's own configuration visible instead of unreachable.
     */
    const organizationId = resolveActiveOrganizationId(auth);
    if (!organizationId)
        return organizationScopeRequiredResponse();
    // .../campaigns/<id>/revisions/<version>/restore
    const campaignId = readPathUuid(req, 4);
    const versionSegment = new URL(req.url).pathname.split('/').filter(Boolean).slice(-2, -1)[0] ?? '';
    const version = Number.parseInt(versionSegment, 10);
    if (!campaignId || !Number.isFinite(version) || version <= 0) {
        return NextResponse.json({ error: 'Missing id or version' }, { status: 400 });
    }
    const container = await createRequestContainer();
    const em = container.resolve('em');
    const scope = { tenantId: auth.tenantId, organizationId };
    /**
     * The expected version comes from the CALLER, and that is the entire point of the check.
     *
     * It used to be read from the database four lines below and handed straight back to the lock, which compared
     * the row against itself — so the guard could never fire, the comment promising that a concurrent edit "must
     * still collide" was false, and an author restoring from a stale history list silently discarded somebody
     * else's save. `enforceCommandOptimisticLock` prefers an explicit expected version over the request header,
     * which is exactly why passing a freshly-read one disabled it.
     *
     * Absent — not defaulted — when the caller sends it as the extension header instead; the platform guard reads
     * the request in that case, and defaulting it to a value would switch the lock off again.
     */
    const body = await req.json().catch(() => null);
    if (body?.updatedAt !== undefined && typeof body.updatedAt !== 'string') {
        return NextResponse.json({
            error: 'updatedAt must be the version string the client last read',
            code: 'marketing_automation.validation.invalidPayload',
        }, { status: 400 });
    }
    const expectedUpdatedAt = typeof body?.updatedAt === 'string' ? body.updatedAt : undefined;
    const campaign = await findOneWithDecryption(em, MarketingCampaign, { id: campaignId, ...scope, deletedAt: null }, undefined, scope);
    if (!campaign)
        return NextResponse.json({ error: 'Not found' }, { status: 404 });
    const revision = await readRevision(em, scope, campaign.id, version);
    if (!revision)
        return NextResponse.json({ error: 'No such version' }, { status: 404 });
    const commandBus = container.resolve('commandBus');
    try {
        const { result, logEntry } = await commandBus.execute('marketing_automation.campaigns.save_graph', {
            input: {
                id: campaign.id,
                // The version the CLIENT last read — not the snapshot's, and not a fresh one. A restore is a write
                // against what the author was looking at, so a concurrent edit collides exactly as it would on save.
                updatedAt: expectedUpdatedAt,
                name: revision.name,
                definition: revision.definition,
                triggers: readTriggers(revision.triggers),
                restoredFrom: version,
            },
            ctx: buildRequestCommandContext(container, auth, req),
        });
        return commandJsonResponse(result, 200, logEntry);
    }
    catch (error) {
        // The save's own errors are already the right ones — a 409 for a concurrent edit, a 400 with a
        // validation code for a snapshot the current rules no longer accept.
        if (isCrudHttpError(error))
            return NextResponse.json(error.body, { status: error.status });
        if (error instanceof CrudHttpError)
            return NextResponse.json(error.body, { status: error.status });
        throw error;
    }
}
export const openApi = {
    tag: 'Marketing Automation',
    summary: "Create or run campaigns/id/revisions/version/restore",
    pathParams: z.object({ "id": z.string().min(1), "version": z.string().min(1) }),
    methods: {
        POST: {
            summary: "Restore a saved version of a campaign",
            tags: ['Marketing Automation'],
            requestBody: { contentType: 'application/json', schema: marketingJsonBodySchema },
            responses: [{ status: 200, description: 'Success', schema: marketingJsonResponseSchema }],
            errors: [
                { status: 400, description: 'Error', schema: marketingErrorSchema },
                { status: 401, description: 'Error', schema: marketingErrorSchema },
                { status: 403, description: 'Error', schema: marketingErrorSchema },
                { status: 404, description: 'Error', schema: marketingErrorSchema },
            ],
        },
    },
};
