import { getStepDefinition } from "./steps.js";
import type { CampaignStep, TriggerSpec } from "./types.js";
export const MAX_RUNS_PER_SUBJECT_PER_HOUR = 20;
export type EventTriggerCatalogItem = {
    eventId: string;
    labelKey: string;
    category: 'customers' | 'sales' | 'marketing';
    optionalModule?: 'sales' | 'catalog';
};
export type SweepSourceCatalogItem = {
    id: string;
    labelKey: string;
    kind: 'population' | 'row';
    optionalModule?: 'sales' | 'catalog';
    defaultSchedule: string;
};
export const EVENT_TRIGGER_CATALOG: readonly EventTriggerCatalogItem[] = [
    { eventId: 'customers.person.created', labelKey: 'marketing_automation.trigger.customers_person_created', category: 'customers' },
    { eventId: 'customers.person.updated', labelKey: 'marketing_automation.trigger.customers_person_updated', category: 'customers' },
    { eventId: 'customers.company.created', labelKey: 'marketing_automation.trigger.customers_company_created', category: 'customers' },
    { eventId: 'customers.deal.created', labelKey: 'marketing_automation.trigger.customers_deal_created', category: 'customers' },
    { eventId: 'customers.deal.won', labelKey: 'marketing_automation.trigger.customers_deal_won', category: 'customers' },
    { eventId: 'customers.deal.lost', labelKey: 'marketing_automation.trigger.customers_deal_lost', category: 'customers' },
    { eventId: 'customers.tag.assigned', labelKey: 'marketing_automation.trigger.customers_tag_assigned', category: 'customers' },
    { eventId: 'customers.tag.removed', labelKey: 'marketing_automation.trigger.customers_tag_removed', category: 'customers' },
    { eventId: 'sales.order.created', labelKey: 'marketing_automation.trigger.sales_order_created', category: 'sales', optionalModule: 'sales' },
    { eventId: 'sales.order.completed', labelKey: 'marketing_automation.trigger.sales_order_completed', category: 'sales', optionalModule: 'sales' },
    { eventId: 'sales.quote.sent', labelKey: 'marketing_automation.trigger.sales_quote_sent', category: 'sales', optionalModule: 'sales' },
    { eventId: 'marketing_automation.score.changed', labelKey: 'marketing_automation.trigger.score_changed', category: 'marketing' },
    { eventId: 'marketing_automation.product.price_dropped', labelKey: 'marketing_automation.trigger.price_dropped', category: 'marketing', optionalModule: 'catalog' },
    { eventId: 'marketing_automation.referral.converted', labelKey: 'marketing_automation.trigger.referral_converted', category: 'marketing' },
    { eventId: 'marketing_automation.inbound.received', labelKey: 'marketing_automation.trigger.inbound_received', category: 'marketing' },
] as const;
export const SWEEP_SOURCE_CATALOG: readonly SweepSourceCatalogItem[] = [
    { id: 'customers', labelKey: 'marketing_automation.sweep.customers', kind: 'population', defaultSchedule: '1d' },
    { id: 'birthdays', labelKey: 'marketing_automation.sweep.birthdays', kind: 'row', defaultSchedule: '1d' },
    { id: 'orders_review_due', labelKey: 'marketing_automation.sweep.orders_review_due', kind: 'row', optionalModule: 'sales', defaultSchedule: '1d' },
    { id: 'offer_expiring', labelKey: 'marketing_automation.sweep.offer_expiring', kind: 'row', optionalModule: 'sales', defaultSchedule: '1d' },
    { id: 'price_drop', labelKey: 'marketing_automation.sweep.price_drop', kind: 'row', optionalModule: 'catalog', defaultSchedule: '6h' },
] as const;
export const KNOWN_EVENT_TRIGGER_IDS = new Set(EVENT_TRIGGER_CATALOG.map((item) => item.eventId));
export const KNOWN_SWEEP_SOURCE_IDS = new Set(SWEEP_SOURCE_CATALOG.map((item) => item.id));
function collectStepEmittedEvents(steps: CampaignStep[], out: Set<string>): void {
    for (const step of steps) {
        const def = getStepDefinition(step.type);
        if (def?.emitsEvents) {
            for (const eventId of def.emitsEvents)
                out.add(eventId);
        }
        if (step.type === 'split' && Array.isArray(step.params.variants)) {
            for (const variant of step.params.variants) {
                if (variant && typeof variant === 'object' && Array.isArray((variant as {
                    steps?: unknown;
                }).steps)) {
                    collectStepEmittedEvents((variant as {
                        steps: CampaignStep[];
                    }).steps, out);
                }
            }
        }
    }
}
/**
 * Save-time cascade guard: refuses any campaign whose own steps emit an event
 * that triggers the same campaign.
 */
export function detectCascadeCycles(triggers: TriggerSpec[], steps: CampaignStep[]): string[] {
    const emitted = new Set<string>();
    collectStepEmittedEvents(steps, emitted);
    const cycles: string[] = [];
    for (const trigger of triggers) {
        if (trigger.kind === 'event' && emitted.has(trigger.eventId)) {
            cycles.push(trigger.eventId);
        }
    }
    return cycles;
}
