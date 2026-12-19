export function diffMembership(previous, next) {
    const before = new Set(previous);
    const after = new Set(next);
    const added = [];
    const removed = [];
    const unchanged = [];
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
