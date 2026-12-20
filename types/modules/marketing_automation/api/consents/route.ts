import type { OpenApiRouteDoc } from "@open-mercato/shared/lib/openapi/types";
import { marketingErrorSchema, marketingJsonResponseSchema, marketingPageQuerySchema } from "../openapi.js";
import { NextResponse } from "next/server";
import { organizationScopeRequiredResponse, resolveActiveOrganizationId } from "@open-mercato/shared/lib/auth/organizationScope";
import type { EntityManager } from "@mikro-orm/postgresql";
import { getAuthFromRequest } from "@open-mercato/shared/lib/auth/server";
import { createRequestContainer } from "@open-mercato/shared/lib/di/container";
import { findAndCountWithDecryption, findWithDecryption } from "@open-mercato/shared/lib/encryption/find";
import { CustomerEntity } from "@open-mercato/core/modules/customers/data/entities";
import { MarketingConsent } from "../../data/entities.js";
import { loadConsentPolicy } from "../../lib/consent-policy.js";
import { parseSalesChannelFilter, salesChannelWhere } from "../../lib/channel-filter.js";
/**
 * The consent register.
 *
 * One row per customer per channel that has a recorded decision. People with no row are not in the
 * table — they are the "no decision" count, which is people minus the email rows. Naming them
 * requires `customers.people.view` as well as the consent grant, because a name and an address are
 * the CRM's data.
 */
const routeMetadata = {
    GET: {
        requireAuth: true,
        requireFeatures: ['marketing_automation.consent.manage', 'customers.people.view'],
    },
};
export const metadata = routeMetadata;
const MAX_PAGE_SIZE = 100;
const SEARCH_CAP = 500;
const STATES = new Set(['subscribed', 'unsubscribed']);
const CHANNELS = new Set(['email', 'sms', 'push']);
type Person = {
    id: string;
    displayName?: string | null;
    primaryEmail?: string | null;
};
export async function GET(req: Request) {
    const auth = await getAuthFromRequest(req);
    if (!auth?.tenantId)
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const organizationId = resolveActiveOrganizationId(auth);
    if (!organizationId)
        return organizationScopeRequiredResponse();
    const url = new URL(req.url);
    const pageSize = Math.min(Math.max(Number.parseInt(url.searchParams.get('pageSize') ?? '25', 10) || 25, 1), MAX_PAGE_SIZE);
    const page = Math.max(Number.parseInt(url.searchParams.get('page') ?? '1', 10) || 1, 1);
    const stateParam = url.searchParams.get('state') ?? '';
    const channelParam = url.searchParams.get('channel') ?? '';
    const query = (url.searchParams.get('q') ?? '').trim().toLowerCase();
    if (stateParam && !STATES.has(stateParam)) {
        return NextResponse.json({ error: 'Invalid state', code: 'marketing_automation.validation.invalidPayload' }, { status: 400 });
    }
    if (channelParam && !CHANNELS.has(channelParam)) {
        return NextResponse.json({ error: 'Invalid channel', code: 'marketing_automation.validation.invalidPayload' }, { status: 400 });
    }
    const container = await createRequestContainer();
    const em = container.resolve<EntityManager>('em');
    const scope = { tenantId: auth.tenantId, organizationId };
    const salesChannelFilter = parseSalesChannelFilter(url.searchParams.get('salesChannelId'));
    const where = {
        ...scope,
        ...(stateParam ? { state: stateParam as 'subscribed' | 'unsubscribed' } : {}),
        ...(channelParam ? { channel: channelParam as 'email' | 'sms' | 'push' | 'whatsapp' | 'web_push' } : {}),
        ...salesChannelWhere(salesChannelFilter),
    };
    const [subscribed, unsubscribed, people, policy] = await Promise.all([
        em.count(MarketingConsent, { ...scope, channel: 'email', state: 'subscribed' }),
        em.count(MarketingConsent, { ...scope, channel: 'email', state: 'unsubscribed' }),
        em.count(CustomerEntity, { ...scope, kind: 'person', deletedAt: null }),
        loadConsentPolicy(container, em, scope),
    ]);
    const present = async (rows: MarketingConsent[]) => {
        const ids = [...new Set(rows.map((row) => row.subjectEntityId))];
        const persons = ids.length === 0
            ? []
            : await findWithDecryption(em, CustomerEntity, { id: { $in: ids }, ...scope, deletedAt: null }, undefined, scope) as Person[];
        const byId = new Map(persons.map((person) => [person.id, person]));
        return rows.map((row) => {
            const person = byId.get(row.subjectEntityId);
            return {
                subjectEntityId: row.subjectEntityId,
                displayName: person?.displayName ?? null,
                email: person?.primaryEmail ?? null,
                channel: row.channel,
                state: row.state,
                source: row.source,
                reason: row.reason ?? null,
                updatedAt: row.updatedAt.toISOString(),
            };
        });
    };
    let items: Awaited<ReturnType<typeof present>>;
    let total: number;
    let searchTruncated = false;
    if (!query) {
        const [rows, counted] = await findAndCountWithDecryption(em, MarketingConsent, where, {
            limit: pageSize,
            offset: (page - 1) * pageSize,
            orderBy: { updatedAt: 'DESC', id: 'ASC' },
        }, scope);
        items = await present(rows);
        total = counted;
    }
    else {
        /**
         * Name and email are encrypted, so the filter cannot be a SQL `ILIKE`.
         *
         * The matching rows (already narrowed by state and channel) are loaded up to a cap, decrypted,
         * and filtered in memory. Past the cap the response says the search was truncated rather than
         * pretending the page is complete.
         */
        const rows = await findWithDecryption(em, MarketingConsent, where, {
            limit: SEARCH_CAP,
            orderBy: { updatedAt: 'DESC', id: 'ASC' },
        }, scope);
        searchTruncated = rows.length === SEARCH_CAP;
        const named = await present(rows);
        const matched = named.filter((row) => `${row.displayName ?? ''} ${row.email ?? ''}`.toLowerCase().includes(query));
        total = matched.length;
        items = matched.slice((page - 1) * pageSize, page * pageSize);
    }
    return NextResponse.json({
        items,
        total,
        page,
        pageSize,
        searchTruncated,
        counts: {
            subscribed,
            unsubscribed,
            unrecorded: Math.max(0, people - subscribed - unsubscribed),
            people,
        },
        unrecordedConsentAllowsSending: policy.unrecordedConsentAllowsSending,
        legacyUpgrade: policy.legacyUpgrade,
    });
}
export const openApi: OpenApiRouteDoc = {
    tag: 'Marketing Automation',
    summary: "Read consents",
    methods: {
        GET: {
            summary: "Read consents",
            tags: ['Marketing Automation'],
            query: marketingPageQuerySchema,
            responses: [{ status: 200, description: 'Success', schema: marketingJsonResponseSchema }],
            errors: [
                { status: 400, description: 'Error', schema: marketingErrorSchema },
                { status: 401, description: 'Error', schema: marketingErrorSchema },
                { status: 403, description: 'Error', schema: marketingErrorSchema },
            ],
        },
    },
};
