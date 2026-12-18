/**
 * Open vs closed deal status, copied from `@open-mercato/core` `customers/lib/dealStatus.ts`
 * (`0.11.1-develop`). Kept here so the engine can classify a status without importing the CRM module.
 *
 * A status this list does not know counts as OPEN. Tenant dictionaries add their own words, and
 * hiding those deals would pause marketing for a status nobody closed.
 */
export const CLOSED_DEAL_STATUSES = ['win', 'won', 'lost', 'loose', 'closed'] as const;
const CLOSED = new Set<string>(CLOSED_DEAL_STATUSES);
export function isClosedDealStatus(value: string | null | undefined): boolean {
    return value != null && CLOSED.has(value.trim().toLowerCase());
}
export function isOpenDealStatus(value: string | null | undefined): boolean {
    return !isClosedDealStatus(value);
}
export type DealOutcome = 'open' | 'won' | 'lost' | 'closed';
/** What a journey should call this deal, from the two columns core actually writes. */
export function classifyDealOutcome(status: string | null | undefined, closureOutcome: string | null | undefined): DealOutcome {
    const closure = closureOutcome?.trim().toLowerCase();
    if (closure === 'won')
        return 'won';
    if (closure === 'lost')
        return 'lost';
    const normalized = status?.trim().toLowerCase();
    if (normalized === 'win' || normalized === 'won')
        return 'won';
    if (normalized === 'lost' || normalized === 'loose')
        return 'lost';
    if (normalized === 'closed')
        return 'closed';
    return 'open';
}
