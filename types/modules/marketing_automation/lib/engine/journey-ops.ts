/**
 * Journey versioning, canary routing, shadow evaluation and synthetic personas.
 *
 * Pure: no ORM, no transport. Production, Shadow-Run and the persona simulator all
 * call `evaluateJourneyGates` so a dry-run cannot drift from a live send.
 */
import { createHash } from "node:crypto";
import { detectDstTransition } from "./gates.js";
export const CANARY_STEPS = [0, 5, 25, 50, 100] as const;
export type CanaryPercent = (typeof CANARY_STEPS)[number];
export type JourneyGateInput = {
    personId: string;
    email?: string | null;
    timeZone?: string | null;
    currency?: string | null;
    consentState?: 'subscribed' | 'unsubscribed' | 'unrecorded' | null;
    suppressed?: boolean;
    holdout?: boolean;
    overdueInvoiceDays?: number | null;
    stockOnHand?: number | null;
    fatigueCount?: number | null;
    fatigueCap?: number | null;
    quietHours?: {
        startHour: number;
        endHour: number;
    } | null;
    at?: Date;
};
export type JourneyDecision = {
    decision: 'would_send' | 'skipped' | 'blocked' | 'deferred';
    reasonCode: string;
    plannedSendAt: string | null;
    path: string[];
};
export function canaryBucket(personId: string, journeyId: string): number {
    const digest = createHash('sha256').update(`${personId}:${journeyId}`).digest();
    return digest.readUInt32BE(0) % 100;
}
export function assignCanaryVersion(input: {
    personId: string;
    journeyId: string;
    canaryPercent: number;
    liveVersionId: string;
    canaryVersionId: string | null;
}): string {
    if (!input.canaryVersionId || input.canaryPercent <= 0)
        return input.liveVersionId;
    if (input.canaryPercent >= 100)
        return input.canaryVersionId;
    return canaryBucket(input.personId, input.journeyId) < input.canaryPercent
        ? input.canaryVersionId
        : input.liveVersionId;
}
function localHour(timeZone: string, at: Date): number {
    try {
        const hour = new Intl.DateTimeFormat('en-GB', { hour: 'numeric', hourCycle: 'h23', timeZone }).format(at);
        return Number(hour);
    }
    catch {
        return at.getUTCHours();
    }
}
export function evaluateJourneyGates(input: JourneyGateInput): JourneyDecision {
    const path = ['entry'];
    if (input.suppressed || input.consentState === 'unsubscribed') {
        return { decision: 'blocked', reasonCode: 'suppression', plannedSendAt: null, path: [...path, 'suppression'] };
    }
    if (input.holdout) {
        return { decision: 'skipped', reasonCode: 'holdout', plannedSendAt: null, path: [...path, 'holdout'] };
    }
    if ((input.overdueInvoiceDays ?? 0) > 14) {
        return { decision: 'skipped', reasonCode: 'overdue_invoice', plannedSendAt: null, path: [...path, 'invoice_guard'] };
    }
    if (input.stockOnHand === 0) {
        return { decision: 'skipped', reasonCode: 'out_of_stock', plannedSendAt: null, path: [...path, 'wms_guard'] };
    }
    const cap = input.fatigueCap ?? 0;
    if (cap > 0 && (input.fatigueCount ?? 0) >= cap) {
        return { decision: 'skipped', reasonCode: 'fatigue_cap', plannedSendAt: null, path: [...path, 'fatigue'] };
    }
    const at = input.at ?? new Date();
    const zone = input.timeZone || 'UTC';
    if (input.quietHours) {
        const hour = localHour(zone, at);
        const { startHour, endHour } = input.quietHours;
        const inQuiet = startHour > endHour
            ? hour >= startHour || hour < endHour
            : hour >= startHour && hour < endHour;
        if (inQuiet) {
            const dst = detectDstTransition(zone, at);
            return {
                decision: 'deferred',
                reasonCode: dst === 'none' ? 'quiet_hours' : 'quiet_hours_dst',
                plannedSendAt: new Date(at.getTime() + 3600000).toISOString(),
                path: [...path, 'quiet_hours'],
            };
        }
    }
    return {
        decision: 'would_send',
        reasonCode: input.currency ? `currency_${input.currency}` : 'ok',
        plannedSendAt: at.toISOString(),
        path: [...path, 'send'],
    };
}
export type SyntheticPersonaId = 'vip_dst' | 'overdue_invoice' | 'suppressed' | 'holdout' | 'out_of_stock' | 'fatigue_cap';
export type SyntheticPersona = {
    id: SyntheticPersonaId;
    labelKey: string;
    fallback: string;
    input: JourneyGateInput;
};
export const SYNTHETIC_PERSONAS: SyntheticPersona[] = [
    {
        id: 'vip_dst',
        labelKey: 'marketing_automation.journeys.personas.vipDst',
        fallback: 'VIP multi-currency (New York, DST change)',
        input: {
            personId: 'persona-vip-dst',
            email: 'vip@example.test',
            timeZone: 'America/New_York',
            currency: 'USD',
            consentState: 'subscribed',
            quietHours: { startHour: 22, endHour: 8 },
            at: new Date('2026-03-08T06:30:00.000Z'),
        },
    },
    {
        id: 'overdue_invoice',
        labelKey: 'marketing_automation.journeys.personas.overdueInvoice',
        fallback: 'B2B debtor (overdue invoice)',
        input: {
            personId: 'persona-overdue',
            email: 'debtor@example.test',
            consentState: 'subscribed',
            overdueInvoiceDays: 21,
        },
    },
    {
        id: 'suppressed',
        labelKey: 'marketing_automation.journeys.personas.suppressed',
        fallback: 'Unsubscribed or suppressed contact',
        input: {
            personId: 'persona-suppressed',
            email: 'gone@example.test',
            consentState: 'unsubscribed',
            suppressed: true,
        },
    },
    {
        id: 'holdout',
        labelKey: 'marketing_automation.journeys.personas.holdout',
        fallback: 'Global holdout group member',
        input: {
            personId: 'persona-holdout',
            email: 'holdout@example.test',
            consentState: 'subscribed',
            holdout: true,
        },
    },
    {
        id: 'out_of_stock',
        labelKey: 'marketing_automation.journeys.personas.outOfStock',
        fallback: 'Customer with out-of-stock WMS product',
        input: {
            personId: 'persona-oos',
            email: 'oos@example.test',
            consentState: 'subscribed',
            stockOnHand: 0,
        },
    },
    {
        id: 'fatigue_cap',
        labelKey: 'marketing_automation.journeys.personas.fatigueCap',
        fallback: 'Fatigue Cap 2.0 exceeded',
        input: {
            personId: 'persona-fatigue',
            email: 'tired@example.test',
            consentState: 'subscribed',
            fatigueCount: 4,
            fatigueCap: 3,
        },
    },
];
export function simulatePersonas(ids?: SyntheticPersonaId[]): Array<SyntheticPersona & {
    result: JourneyDecision;
}> {
    const selected = ids?.length ? SYNTHETIC_PERSONAS.filter((persona) => ids.includes(persona.id)) : SYNTHETIC_PERSONAS;
    return selected.map((persona) => ({ ...persona, result: evaluateJourneyGates(persona.input) }));
}
export type JourneyDiffNode = {
    id: string;
    change: 'added' | 'changed' | 'removed';
    label: string;
    details: string[];
};
type StepLike = {
    id?: string;
    type?: string;
    params?: Record<string, unknown>;
};
function readSteps(definition: Record<string, unknown> | null | undefined): StepLike[] {
    const steps = definition && Array.isArray(definition.steps) ? definition.steps : [];
    return steps.filter((step): step is StepLike => Boolean(step) && typeof step === 'object');
}
function humanParam(key: string, value: unknown): string {
    if (key === 'delayDays' || key === 'days')
        return `Delay: ${String(value)} days`;
    if (key === 'templateId' || key === 'templateName')
        return `Template: ${String(value)}`;
    if (key === 'invoiceGuard' || key === 'overdueInvoiceGuard')
        return `Overdue Invoice Guard: ${value ? 'On' : 'Off'}`;
    return `${key}: ${String(value)}`;
}
export function diffJourneyDefinitions(baseline: Record<string, unknown> | null | undefined, candidate: Record<string, unknown> | null | undefined): JourneyDiffNode[] {
    const left = new Map(readSteps(baseline).map((step, index) => [step.id ?? `step-${index}`, step]));
    const right = new Map(readSteps(candidate).map((step, index) => [step.id ?? `step-${index}`, step]));
    const nodes: JourneyDiffNode[] = [];
    for (const [id, step] of right) {
        const previous = left.get(id);
        if (!previous) {
            nodes.push({ id, change: 'added', label: step.type ?? id, details: ['Added'] });
            continue;
        }
        const details: string[] = [];
        const keys = new Set([...Object.keys(previous.params ?? {}), ...Object.keys(step.params ?? {})]);
        for (const key of keys) {
            const before = previous.params?.[key];
            const after = step.params?.[key];
            if (JSON.stringify(before) !== JSON.stringify(after)) {
                details.push(`${humanParam(key, before)} → ${humanParam(key, after)}`);
            }
        }
        if (previous.type !== step.type)
            details.push(`Type: ${previous.type ?? 'unknown'} → ${step.type ?? 'unknown'}`);
        if (details.length > 0)
            nodes.push({ id, change: 'changed', label: step.type ?? id, details });
    }
    for (const [id, step] of left) {
        if (!right.has(id))
            nodes.push({ id, change: 'removed', label: step.type ?? id, details: ['Removed'] });
    }
    return nodes;
}
export const NOOP_CHANNEL_TRANSPORT = {
    kind: 'noop' as const,
    send: async () => ({ delivered: false, shadow: true }),
};
