import { findOneWithDecryption, findWithDecryption } from "@open-mercato/shared/lib/encryption/find";
import { CustomerEntity } from "@open-mercato/core/modules/customers/data/entities";
import { chooseAssignee } from "./engine/lead-routing.js";
import { CUSTOMER_ENTITIES } from "./external/tables.js";
/** The config key holding the rep pool for this tenant. */
export const LEAD_ROUTING_CONFIG = 'leadRoutingUserIds';
/** The configured pool, or an empty one. Scope inside the options object — see `lib/tiers.ts`. */
export async function loadRoutingPool(container, scope) {
    let service;
    try {
        service = container.resolve('moduleConfigService');
    }
    catch {
        return [];
    }
    try {
        const value = await service.getValue('marketing_automation', LEAD_ROUTING_CONFIG, { scope });
        if (!Array.isArray(value))
            return [];
        return value.filter((entry) => typeof entry === 'string' && entry.trim().length > 0);
    }
    catch {
        return [];
    }
}
/**
 * How many live leads each rep owns.
 *
 * Counted across the whole organization rather than per campaign: a rep's capacity is not a per-campaign fact,
 * and routing one campaign evenly while another piles onto the same person is not routing.
 */
export async function loadOwnerLoad(em, scope, userIds) {
    if (userIds.length === 0)
        return {};
    const placeholders = userIds.map(() => '?').join(', ');
    const rows = await em.getConnection().execute(`select owner_user_id, count(*)::text as total
       from ${CUSTOMER_ENTITIES}
      where tenant_id = ? and organization_id = ?
        and deleted_at is null
        and kind = 'person'
        and owner_user_id in (${placeholders})
      group by owner_user_id`, [scope.tenantId, scope.organizationId, ...userIds]);
    const load = {};
    for (const row of rows)
        load[row.owner_user_id] = Number.parseInt(row.total ?? '0', 10) || 0;
    return load;
}
/** The routing decision for one lead, with the pool and the load read for it. */
export async function decideAssignment(em, container, scope, input) {
    const pool = await loadRoutingPool(container, scope);
    if (pool.length === 0)
        return { assign: false, reason: 'empty_pool' };
    const customer = await findOneWithDecryption(em, CustomerEntity, { id: input.subjectEntityId, ...scope, deletedAt: null }, undefined, scope);
    const load = await loadOwnerLoad(em, scope, pool);
    return chooseAssignee({
        pool,
        load,
        currentOwnerUserId: customer?.ownerUserId ?? null,
        reassign: input.reassign,
    });
}
/**
 * What each rep in the pool received since a given moment.
 *
 * Display names are read through the DECRYPTING finder: they are encrypted at rest, and a digest listing
 * ciphertext would be worse than no digest.
 */
/**
 * How many new leads one rep's digest lists.
 *
 * A ceiling per rep rather than one shared across the pool: shared, the busiest rep took all of it. The
 * number is a readability limit as much as a query one — a notification naming more people than this is
 * not something anybody reads to the end.
 */
export const MAX_DIGEST_LEADS_PER_REP = 50;
export async function buildRepDigests(em, scope, pool, since) {
    if (pool.length === 0)
        return [];
    const load = await loadOwnerLoad(em, scope, pool);
    /**
     * "New this week" is by CREATION, not by assignment.
     *
     * The owner column carries no history — an assignment date would need one — so this reports the leads that
     * arrived in the window and belong to the rep now. Stated plainly in the digest copy rather than dressed up
     * as an assignment log.
     */
    /**
     * One query per rep, each with its own ceiling.
     *
     * It used to be a single query over the whole pool with `limit: 200`, ordered by creation — so the
     * busiest rep's newest two hundred leads filled the budget and every other rep got an empty digest.
     * An empty digest is then dropped as not worth sending, so the quiet reps were told nothing at all and
     * nothing anywhere said why.
     *
     * A pool is the handful of people named on the marketing settings screen, so the extra queries cost
     * little, and each rep's share of their own digest is no longer something a colleague can take.
     */
    const perRep = await Promise.all(pool.map(async (ownerUserId) => (await findWithDecryption(em, CustomerEntity, {
        ...scope,
        kind: 'person',
        deletedAt: null,
        ownerUserId,
        createdAt: { $gte: since },
    }, { orderBy: { createdAt: 'DESC' }, limit: MAX_DIGEST_LEADS_PER_REP }, scope))));
    const rows = perRep.flat();
    const byOwner = new Map();
    for (const row of rows) {
        if (!row.ownerUserId)
            continue;
        const list = byOwner.get(row.ownerUserId) ?? [];
        // Ten is a digest; a hundred is a report somebody has to open anyway.
        if (list.length < 10)
            list.push({ id: row.id, displayName: row.displayName ?? row.id });
        byOwner.set(row.ownerUserId, list);
    }
    return pool.map((userId) => ({
        userId,
        newLeads: byOwner.get(userId) ?? [],
        totalOwned: load[userId] ?? 0,
    }));
}
