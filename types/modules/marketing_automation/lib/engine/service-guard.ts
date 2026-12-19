export type ServiceGuardBehavior = 'hold' | 'skip' | 'exit';
export type ServiceGuardPolicy = {
    enabled: boolean;
    onOpenReturn: boolean;
    onOpenWarranty: boolean;
    behavior: ServiceGuardBehavior;
    holdDays: number;
};
export const DEFAULT_SERVICE_GUARD: ServiceGuardPolicy = {
    enabled: true,
    onOpenReturn: true,
    onOpenWarranty: true,
    behavior: 'hold',
    holdDays: 14,
};
export type ServiceCase = {
    kind: 'return' | 'warranty';
    id: string;
    label: string;
    openedAt: string;
    href: string | null;
};
export function resolveServiceGuard(tenant: Partial<ServiceGuardPolicy> | null | undefined, campaign: Partial<ServiceGuardPolicy> | null | undefined): ServiceGuardPolicy {
    return {
        enabled: campaign?.enabled ?? tenant?.enabled ?? DEFAULT_SERVICE_GUARD.enabled,
        onOpenReturn: campaign?.onOpenReturn ?? tenant?.onOpenReturn ?? DEFAULT_SERVICE_GUARD.onOpenReturn,
        onOpenWarranty: campaign?.onOpenWarranty ?? tenant?.onOpenWarranty ?? DEFAULT_SERVICE_GUARD.onOpenWarranty,
        behavior: campaign?.behavior ?? tenant?.behavior ?? DEFAULT_SERVICE_GUARD.behavior,
        holdDays: campaign?.holdDays ?? tenant?.holdDays ?? DEFAULT_SERVICE_GUARD.holdDays,
    };
}
export function matchingServiceCases(policy: ServiceGuardPolicy, cases: ServiceCase[]): ServiceCase[] {
    if (!policy.enabled)
        return [];
    return cases.filter((entry) => ((entry.kind === 'return' && policy.onOpenReturn) || (entry.kind === 'warranty' && policy.onOpenWarranty)));
}
export function isTransactionalPurpose(purpose: string | null | undefined): boolean {
    return purpose === 'transactional' || purpose === 'doi' || purpose === 'service';
}
