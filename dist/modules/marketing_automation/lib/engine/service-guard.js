export const DEFAULT_SERVICE_GUARD = {
    enabled: true,
    onOpenReturn: true,
    onOpenWarranty: true,
    behavior: 'hold',
    holdDays: 14,
};
export function resolveServiceGuard(tenant, campaign) {
    return {
        enabled: campaign?.enabled ?? tenant?.enabled ?? DEFAULT_SERVICE_GUARD.enabled,
        onOpenReturn: campaign?.onOpenReturn ?? tenant?.onOpenReturn ?? DEFAULT_SERVICE_GUARD.onOpenReturn,
        onOpenWarranty: campaign?.onOpenWarranty ?? tenant?.onOpenWarranty ?? DEFAULT_SERVICE_GUARD.onOpenWarranty,
        behavior: campaign?.behavior ?? tenant?.behavior ?? DEFAULT_SERVICE_GUARD.behavior,
        holdDays: campaign?.holdDays ?? tenant?.holdDays ?? DEFAULT_SERVICE_GUARD.holdDays,
    };
}
export function matchingServiceCases(policy, cases) {
    if (!policy.enabled)
        return [];
    return cases.filter((entry) => ((entry.kind === 'return' && policy.onOpenReturn) || (entry.kind === 'warranty' && policy.onOpenWarranty)));
}
export function isTransactionalPurpose(purpose) {
    return purpose === 'transactional' || purpose === 'doi' || purpose === 'service';
}
