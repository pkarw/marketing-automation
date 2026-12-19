import type { EntityManager } from "@mikro-orm/postgresql";
import { findOneWithDecryption, findWithDecryption } from "@open-mercato/shared/lib/encryption/find";
import { MarketingCampaign, MarketingCampaignRun, MarketingSalesReplyPause } from "../data/entities.js";
import { findSubjectByEmailWithIndex } from "./email-index.js";
import { MESSAGE_CHANNEL_LINKS, EXTERNAL_MESSAGES, CUSTOMER_PERSON_COMPANY_LINKS } from "./external/tables.js";
import { DEFAULT_SALES_REPLY_PAUSE_CONFIG, readSalesReplyPauseConfig, SALES_REPLY_PAUSE_CONFIG_KEY, type SalesReplyAutoPauseConfig, } from "./attribution-config.js";
export type InboundMessagePayload = {
    direction?: string | null;
    channelLinkId?: string | null;
    messageChannelLinkId?: string | null;
    conversationId?: string | null;
    messageId?: string | null;
    channelId?: string | null;
    channelType?: string | null;
    tenantId?: string | null;
    organizationId?: string | null;
};
export function isInboundSalesReply(payload: InboundMessagePayload): boolean {
    if (payload.direction && payload.direction !== 'inbound')
        return false;
    return true;
}
export function personMessageUrl(personEntityId: string, conversationId?: string | null): string {
    const base = `/backend/customers/people/${personEntityId}`;
    return conversationId ? `${base}?thread=${encodeURIComponent(conversationId)}` : base;
}
async function loadConfig(container: {
    resolve: <T>(name: string) => T;
}, scope: {
    tenantId: string;
    organizationId: string;
}): Promise<SalesReplyAutoPauseConfig> {
    try {
        const service = container.resolve<{
            getValue: (moduleId: string, name: string, options?: {
                scope?: unknown;
                defaultValue?: unknown;
            }) => Promise<unknown>;
        }>('moduleConfigService');
        const value = await service.getValue('marketing_automation', SALES_REPLY_PAUSE_CONFIG_KEY, { scope, defaultValue: DEFAULT_SALES_REPLY_PAUSE_CONFIG });
        return readSalesReplyPauseConfig(value);
    }
    catch {
        return DEFAULT_SALES_REPLY_PAUSE_CONFIG;
    }
}
export async function pauseRunsForInboundReply(em: EntityManager, container: {
    resolve: <T>(name: string) => T;
}, payload: InboundMessagePayload): Promise<number> {
    if (!isInboundSalesReply(payload))
        return 0;
    const tenantId = typeof payload.tenantId === 'string' ? payload.tenantId : null;
    const organizationId = typeof payload.organizationId === 'string' ? payload.organizationId : null;
    if (!tenantId || !organizationId)
        return 0;
    const scope = { tenantId, organizationId };
    const config = await loadConfig(container, scope);
    if (!config.enabled)
        return 0;
    const linkId = payload.channelLinkId ?? payload.messageChannelLinkId;
    if (!linkId)
        return 0;
    let fromAddress: string | null = null;
    let direction: string | null = payload.direction ?? null;
    try {
        const links = await em.execute<Array<{
            direction: string;
            from_address: string | null;
        }>>(`select l.direction, m.from_address
         from ${MESSAGE_CHANNEL_LINKS} l
         left join ${EXTERNAL_MESSAGES} m on m.id = l.external_message_id
        where l.id = ? and l.tenant_id = ? and l.organization_id = ?
        limit 1`, [linkId, tenantId, organizationId]);
        direction = links[0]?.direction ?? direction;
        fromAddress = links[0]?.from_address ?? null;
    }
    catch {
        return 0;
    }
    if (direction && direction !== 'inbound')
        return 0;
    if (!fromAddress)
        return 0;
    const subjectId = await findSubjectByEmailWithIndex(em, scope, fromAddress);
    if (!subjectId)
        return 0;
    const subjectIds = [subjectId];
    if (config.scope === 'company') {
        try {
            const companies = await em.execute<Array<{
                company_entity_id: string;
            }>>(`select company_entity_id from ${CUSTOMER_PERSON_COMPANY_LINKS}
          where person_entity_id = ? and tenant_id = ? and organization_id = ? and deleted_at is null`, [subjectId, tenantId, organizationId]);
            for (const company of companies) {
                const people = await em.execute<Array<{
                    person_entity_id: string;
                }>>(`select person_entity_id from ${CUSTOMER_PERSON_COMPANY_LINKS}
            where company_entity_id = ? and tenant_id = ? and organization_id = ? and deleted_at is null`, [company.company_entity_id, tenantId, organizationId]);
                for (const person of people)
                    subjectIds.push(person.person_entity_id);
            }
        }
        catch {
            // Company scope falls back to the person who replied.
        }
    }
    const runs = await findWithDecryption(em, MarketingCampaignRun, {
        ...scope,
        subjectEntityId: { $in: [...new Set(subjectIds)] },
        status: { $in: ['running', 'waiting', 'claimed'] },
    }, undefined, scope);
    let paused = 0;
    const now = new Date();
    for (const run of runs) {
        const campaign = await findOneWithDecryption(em, MarketingCampaign, { id: run.campaignId, ...scope, deletedAt: null }, undefined, scope);
        const definition = (campaign?.definition ?? {}) as {
            exitCriteria?: {
                salesReplyAutoPause?: {
                    mode?: string;
                    scope?: string;
                    reaction?: string;
                    pauseDays?: number;
                };
            };
        };
        const override = definition.exitCriteria?.salesReplyAutoPause;
        if (override?.mode === 'off')
            continue;
        const reaction = override?.reaction === 'exit' || (override?.mode !== 'always' && config.reaction === 'exit') ? 'exit' : 'pause';
        const pauseDays = override?.pauseDays ?? config.pauseDays;
        if (reaction === 'exit') {
            run.status = 'exited';
            run.completedAt = now;
        }
        else {
            run.status = 'paused';
            run.resumeAt = new Date(now.getTime() + pauseDays * 86400000);
        }
        const url = personMessageUrl(subjectId, payload.conversationId);
        em.persist(em.create(MarketingSalesReplyPause, {
            ...scope,
            runId: run.id,
            campaignId: run.campaignId,
            subjectEntityId: run.subjectEntityId ?? subjectId,
            conversationId: payload.conversationId ?? null,
            messageId: payload.messageId ?? null,
            channelId: payload.channelId ?? null,
            channelType: payload.channelType ?? null,
            messageUrl: url,
            pausedAt: now,
            resumeAt: run.resumeAt ?? null,
            reaction,
            explain: 'sales_reply_received',
        }));
        paused += 1;
    }
    await em.flush();
    return paused;
}
export async function resumePausedRun(em: EntityManager, scope: {
    tenantId: string;
    organizationId: string;
}, runId: string): Promise<boolean> {
    const run = await findOneWithDecryption(em, MarketingCampaignRun, { id: runId, ...scope }, undefined, scope);
    if (!run || run.status !== 'paused')
        return false;
    run.status = 'waiting';
    run.resumeAt = new Date();
    const pause = await findOneWithDecryption(em, MarketingSalesReplyPause, { ...scope, runId, resumedAt: null }, undefined, scope);
    if (pause)
        pause.resumedAt = new Date();
    await em.flush();
    return true;
}
