import type { EntityManager } from "@mikro-orm/postgresql";
import { MarketingMessageSend, MarketingMessageSendEvent } from "../../data/entities.js";
import { filterMppOpens, stoConfidence, type EngagementSignal } from "../engine/mpp.js";
import { MINIMUM_OPENS_FOR_PATTERN, pickPreferredHour } from "./send-time.js";
import { usableTimeZone } from "../engine/gates.js";
import { loadSubjectTimeZone } from "../subject-document.js";
import type { SubjectScope } from "../scope.js";
import { findWithDecryption } from "@open-mercato/shared/lib/encryption/find";
export type ExplainableSto = {
    hour: number | null;
    timeZone: string;
    confidence: 'high' | 'medium' | 'fallback';
    clickCount: number;
    genuineOpenCount: number;
    filteredMppOpens: number;
    fallbackHour: number;
    explanation: string;
};
const ORG_FALLBACK_HOUR = 10;
export async function loadOrgHourlyEngagement(em: EntityManager, scope: SubjectScope, timeZone: string): Promise<{
    heatmap: Array<{
        dow: number;
        hour: number;
        count: number;
    }>;
    filteredMppOpens: number;
    genuineOpens: number;
    clicks: number;
}> {
    const zone = usableTimeZone(timeZone);
    const events = await findWithDecryption(em, MarketingMessageSendEvent, {
        ...scope,
        type: { $in: ['opened', 'clicked'] },
    }, { limit: 20000 }, scope);
    const sendIds = [...new Set(events.map((event) => event.sendId).filter((id): id is string => Boolean(id)))];
    const sends = sendIds.length
        ? await findWithDecryption(em, MarketingMessageSend, { ...scope, id: { $in: sendIds } }, undefined, scope)
        : [];
    const sentAt = new Map(sends.map((send) => [send.id, send.sentAt]));
    const signals: EngagementSignal[] = events.map((event) => ({
        type: event.type,
        occurredAt: event.occurredAt,
        sentAt: event.sendId ? sentAt.get(event.sendId) ?? null : null,
    }));
    const filtered = filterMppOpens(signals);
    const heatmapMap = new Map<string, number>();
    const add = (date: Date) => {
        const local = new Date(date.toLocaleString('en-US', { timeZone: zone }));
        const key = `${local.getDay()}:${local.getHours()}`;
        heatmapMap.set(key, (heatmapMap.get(key) ?? 0) + 1);
    };
    for (const click of filtered.clicks)
        add(click.occurredAt);
    for (const open of filtered.genuineOpens)
        add(open.occurredAt);
    const heatmap = [...heatmapMap.entries()].map(([key, count]) => {
        const [dow, hour] = key.split(':').map(Number);
        return { dow, hour, count };
    });
    return {
        heatmap,
        filteredMppOpens: filtered.filteredMppOpens,
        genuineOpens: filtered.genuineOpens.length,
        clicks: filtered.clicks.length,
    };
}
export async function loadExplainableSto(em: EntityManager, scope: SubjectScope, options: {
    subjectEntityId?: string;
    campaignId?: string;
    timeZone?: string;
} = {}): Promise<ExplainableSto> {
    const timeZone = options.subjectEntityId
        ? await loadSubjectTimeZone(em, options.subjectEntityId, scope)
        : (options.timeZone ?? 'UTC');
    const events = await findWithDecryption(em, MarketingMessageSendEvent, {
        ...scope,
        ...(options.campaignId ? { campaignId: options.campaignId } : {}),
        type: { $in: ['opened', 'clicked'] },
    }, { limit: 5000 }, scope);
    let scoped = events;
    if (options.subjectEntityId) {
        const sends = await findWithDecryption(em, MarketingMessageSend, { ...scope, subjectEntityId: options.subjectEntityId }, undefined, scope);
        const sendIds = new Set(sends.map((send) => send.id));
        const runIds = new Set(sends.map((send) => send.runId).filter((id): id is string => Boolean(id)));
        scoped = events.filter((event) => (event.sendId && sendIds.has(event.sendId)) || runIds.has(event.runId));
    }
    const sendRows = await findWithDecryption(em, MarketingMessageSend, { ...scope }, { limit: 5000 }, scope);
    const sentAt = new Map(sendRows.map((send) => [send.id, send.sentAt]));
    const filtered = filterMppOpens(scoped.map((event) => ({
        type: event.type,
        occurredAt: event.occurredAt,
        sentAt: event.sendId ? sentAt.get(event.sendId) ?? null : null,
    })));
    const hourCounts = new Map<number, number>();
    const bump = (date: Date, weight: number) => {
        const hour = Number(new Intl.DateTimeFormat('en-GB', { timeZone: usableTimeZone(timeZone), hour: '2-digit', hour12: false }).format(date)) % 24;
        hourCounts.set(hour, (hourCounts.get(hour) ?? 0) + weight);
    };
    for (const click of filtered.clicks)
        bump(click.occurredAt, 2);
    for (const open of filtered.genuineOpens)
        bump(open.occurredAt, 1);
    const preferred = pickPreferredHour([...hourCounts.entries()].map(([hour, opens]) => ({ hour, opens })), MINIMUM_OPENS_FOR_PATTERN);
    const org = await loadOrgHourlyEngagement(em, scope, timeZone);
    const orgHour = pickPreferredHour(Object.values(org.heatmap.reduce<Record<number, {
        hour: number;
        opens: number;
    }>>((acc, cell) => {
        acc[cell.hour] = { hour: cell.hour, opens: (acc[cell.hour]?.opens ?? 0) + cell.count };
        return acc;
    }, {})), 1) ?? ORG_FALLBACK_HOUR;
    const confidence = stoConfidence({
        clickCount: filtered.clicks.length,
        genuineOpenCount: filtered.genuineOpens.length,
        minimum: MINIMUM_OPENS_FOR_PATTERN,
    });
    const hour = confidence === 'fallback' ? orgHour : preferred;
    return {
        hour,
        timeZone: usableTimeZone(timeZone),
        confidence,
        clickCount: filtered.clicks.length,
        genuineOpenCount: filtered.genuineOpens.length,
        filteredMppOpens: filtered.filteredMppOpens,
        fallbackHour: orgHour,
        explanation: confidence === 'fallback'
            ? `Organisation fallback ${orgHour}:00 (${usableTimeZone(timeZone)}) — ${filtered.clicks.length + filtered.genuineOpens.length} of ${MINIMUM_OPENS_FOR_PATTERN} required interactions. Filtered ${filtered.filteredMppOpens} Apple MPP opens.`
            : `Send at ${hour}:00 (${usableTimeZone(timeZone)}) from ${filtered.clicks.length} clicks and ${filtered.genuineOpens.length} genuine opens. Filtered ${filtered.filteredMppOpens} Apple MPP opens.`,
    };
}
