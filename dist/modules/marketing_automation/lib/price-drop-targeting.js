export async function resolvePriceDropAudience(input) {
    if (!input.includeAbandonedCarts) {
        return { subjectEntityIds: [...new Set(input.watchSubjectIds)], source: 'watches' };
    }
    // Cart targeting stays off: there is no stable query by catalogProductId.
    return { subjectEntityIds: [...new Set(input.watchSubjectIds)], source: 'watches' };
}
