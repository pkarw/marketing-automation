/**
 * Incremental audience membership. A full dump of the tenant is never sent.
 */
export type MembershipDelta = {
    added: string[];
    removed: string[];
    unchanged: string[];
};
export function diffMembership(previous: Iterable<string>, next: Iterable<string>): MembershipDelta {
    const before = new Set(previous);
    const after = new Set(next);
    const added: string[] = [];
    const removed: string[] = [];
    const unchanged: string[] = [];
    for (const hash of after) {
        if (before.has(hash))
            unchanged.push(hash);
        else
            added.push(hash);
    }
    for (const hash of before) {
        if (!after.has(hash))
            removed.push(hash);
    }
    added.sort();
    removed.sort();
    unchanged.sort();
    return { added, removed, unchanged };
}
